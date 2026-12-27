import { Router } from "express";
import { env } from "../config/env.js";
import { requireUser } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { readPage } from "../middleware/page.js";
import { parse } from "../middleware/validate.js";
import { Plan, Template } from "../models/content.js";
import { nextInvoiceNumber, Order, type OrderDoc } from "../models/Order.js";
import { enqueue } from "../services/queue.js";
import { createPaymentOrder, isGenuinePayment } from "../services/payments.js";
import { orderSchema, verifySchema } from "../validation.js";

export const orderRoutes = Router();
orderRoutes.use(requireUser);

/** What a customer may see: everything except Razorpay's order number and the user link. */
export function publicOrder(order: OrderDoc) {
  const { user: _user, razorpayOrderId: _razorpay, ...rest } = order.toJSON() as unknown as Record<string, unknown>;
  return rest;
}

orderRoutes.get("/", async (req, res) => {
  const { items, ...rest } = await readPage(req, Order.find({ user: req.user!._id }).sort({ createdAt: -1, _id: -1 }));
  res.json({ items: items.map(publicOrder), ...rest });
});
orderRoutes.get("/:id", async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user!._id });
  if (!order) throw new HttpError(404, "We could not find that order.");
  res.json({ item: publicOrder(order) });
});

orderRoutes.post("/", async (req, res) => {
  const { itemType, slug, name, phone } = parse(orderSchema, req.body);
  // The price always comes from the database, never from the browser.
  const item = itemType === "plan" ? await Plan.findOne({ slug }) : await Template.findOne({ slug });
  if (!item) throw new HttpError(404, "This item is no longer available. Choose another one.");
  const user = req.user!;
  const customer = { name, phone, email: user.email };
  const itemName = itemType === "plan" ? `${item.name} plan` : `${item.name} template`;

  // Coming back to an unpaid order from the last day continues it instead of adding another one.
  const yesterday = new Date(Date.now() - 24 * 60 * 60_000);
  let order = await Order.findOneAndUpdate(
    { user: user._id, itemType, itemSlug: slug, amount: item.price, paymentStatus: "pending", createdAt: { $gt: yesterday } },
    { $set: { customer, itemName } }, { returnDocument: "after", sort: { createdAt: -1 } },
  );
  if (!order) {
    const payment = await createPaymentOrder({ amount: item.price, receipt: `sk_${Date.now()}` });
    order = await Order.create({ user: user._id, itemType, itemSlug: slug, itemName, amount: item.price, customer, razorpayOrderId: payment.id });
  }
  if (!user.phone) { user.phone = phone; await user.save(); }
  res.status(201).json({
    order: publicOrder(order),
    payment: { keyId: env.RAZORPAY_KEY_ID, orderId: order.razorpayOrderId, amount: order.amount * 100, currency: order.currency },
  });
});

orderRoutes.post("/:id/verify", async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parse(verifySchema, req.body);
  const order = await Order.findOne({ _id: req.params.id, user: req.user!._id });
  if (!order || order.razorpayOrderId !== razorpay_order_id) throw new HttpError(404, "We could not find that order.");
  if (!isGenuinePayment(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
    throw new HttpError(400, "We could not confirm this payment. If money left your account, contact us with your payment reference.");
  }
  if (order.paymentStatus === "paid") return void res.json({ order: publicOrder(order) });

  // Only the first of two simultaneous confirmations may mark it paid and send the email.
  const paid = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: "pending" },
    { $set: { paymentStatus: "paid", razorpayPaymentId: razorpay_payment_id, paidAt: new Date(), invoiceNumber: await nextInvoiceNumber() } },
    { returnDocument: "after" },
  );
  if (paid) await enqueue("order-email", { id: paid.id });
  res.json({ order: publicOrder(paid ?? (await Order.findById(order._id))!) });
});
