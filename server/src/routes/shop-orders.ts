import { Router } from "express";
import { findProduct } from "../catalog.js";
import { env } from "../config/env.js";
import { requireUser } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { idempotent } from "../middleware/idempotency.js";
import { readPage } from "../middleware/page.js";
import { parse } from "../middleware/validate.js";
import { nextInvoiceNumber } from "../models/Order.js";
import { ShopOrder, type ShopOrderDoc } from "../models/ShopOrder.js";
import { enqueue } from "../services/queue.js";
import { createPaymentOrder, findPayment, isGenuinePayment } from "../services/payments.js";
import { shopOrderSchema, verifySchema } from "../validation.js";

export const shopOrderRoutes = Router();
shopOrderRoutes.use(requireUser);

const publicOrder = (order: ShopOrderDoc) => ({
  id: order.id as string, items: order.items, total: order.total, currency: order.currency, delivery: order.delivery,
  paymentStatus: order.paymentStatus, orderNumber: order.orderNumber, paidAt: order.paidAt, createdAt: order.createdAt,
});

/** Marks an order paid. Only the first of several confirmations changes it and sends the email. */
export async function markPaid(order: ShopOrderDoc, razorpayPaymentId: string): Promise<ShopOrderDoc> {
  if (order.paymentStatus === "paid") return order;
  const paid = await ShopOrder.findOneAndUpdate(
    { _id: order._id, paymentStatus: "pending" },
    { $set: { paymentStatus: "paid", razorpayPaymentId, paidAt: new Date(), orderNumber: await nextInvoiceNumber() } },
    { returnDocument: "after" },
  );
  if (paid) await enqueue("shop-order-email", { id: paid.id });
  return paid ?? (await ShopOrder.findById(order._id))!;
}

/** Only paid orders: an unfinished payment is not an order yet. */
shopOrderRoutes.get("/", async (req, res) => {
  const { items, ...rest } = await readPage(req, ShopOrder.find({ user: req.user!._id, paymentStatus: "paid" }).sort({ paidAt: -1, _id: -1 }));
  res.json({ items: items.map(publicOrder), ...rest });
});
shopOrderRoutes.get("/:id", async (req, res) => {
  const order = await ShopOrder.findOne({ _id: req.params.id, user: req.user!._id });
  if (!order) throw new HttpError(404, "We could not find that order.");
  res.json({ item: publicOrder(order) });
});

shopOrderRoutes.post("/", idempotent, async (req, res) => {
  const { items: wanted, total: shown, ...address } = parse(shopOrderSchema, req.body);
  const user = req.user!;
  const items = wanted.map(({ id, quantity }) => {
    const product = findProduct(id);
    if (!product) throw new HttpError(409, "Something in your cart is no longer sold. Remove it and try again.");
    return { productId: id, ...product, quantity };
  });
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (total !== shown) throw new HttpError(409, "Prices have changed since you opened this page. Refresh it to see the new total.");

  const delivery = { ...address, email: user.email }, basket = items.map((item) => `${item.productId}x${item.quantity}`).sort().join(",");
  // Trying again within a day continues the unpaid order instead of adding another one.
  let order = await ShopOrder.findOneAndUpdate(
    { user: user._id, basket, total, paymentStatus: "pending", createdAt: { $gt: new Date(Date.now() - 24 * 60 * 60_000) } },
    { $set: { delivery } }, { returnDocument: "after", sort: { createdAt: -1 } },
  );
  if (order) { // it may have been paid without us hearing of it, for example when the connection dropped
    const paymentId = await findPayment(order.razorpayOrderId, order.total, order.currency);
    if (paymentId) return void res.json({ order: publicOrder(await markPaid(order, paymentId)), payment: null });
  }
  if (!order) {
    const payment = await createPaymentOrder({ amount: total / 100, receipt: `shop_${Date.now()}` });
    order = await ShopOrder.create({ user: user._id, items, total, basket, delivery, razorpayOrderId: payment.id });
  }
  if (!user.phone) { user.phone = address.phone; await user.save(); }
  res.status(201).json({ order: publicOrder(order), payment: { keyId: env.RAZORPAY_KEY_ID, orderId: order.razorpayOrderId, amount: total, currency: order.currency } });
});

shopOrderRoutes.post("/:id/verify", async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parse(verifySchema, req.body);
  const order = await ShopOrder.findOne({ _id: req.params.id, user: req.user!._id });
  if (!order || order.razorpayOrderId !== razorpay_order_id) throw new HttpError(404, "We could not find that order.");
  if (!isGenuinePayment(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
    throw new HttpError(400, "We could not confirm this payment. If money left your account, contact us with your payment reference.");
  }
  if (order.paymentStatus === "paid") return void res.json({ order: publicOrder(order) });
  const paymentId = await findPayment(razorpay_order_id, order.total, order.currency, razorpay_payment_id);
  if (!paymentId) throw new HttpError(400, "Razorpay has not finished this payment yet. Please try again in a minute.");
  res.json({ order: publicOrder(await markPaid(order, paymentId)) });
});
