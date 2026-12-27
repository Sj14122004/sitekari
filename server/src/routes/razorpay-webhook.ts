import express, { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { HttpError } from "../middleware/errors.js";
import { ShopOrder } from "../models/ShopOrder.js";
import { isGenuineWebhook } from "../services/payments.js";
import { markPaid } from "./shop-orders.js";

const paidEvent = z.object({
  event: z.literal(["payment.captured", "order.paid"]),
  payload: z.object({ payment: z.object({ entity: z.object({ id: z.string(), order_id: z.string(), amount: z.number(), currency: z.string() }) }) }),
});

/** Razorpay calls this when money arrives, so an order is confirmed even if the customer closed the browser. */
export const razorpayWebhook = Router();
razorpayWebhook.post("/", express.raw({ type: () => true, limit: "200kb" }), async (req, res) => {
  if (!env.RAZORPAY_WEBHOOK_SECRET) throw new HttpError(503, "The webhook is not set up.");
  if (!Buffer.isBuffer(req.body) || !isGenuineWebhook(req.body, req.get("x-razorpay-signature") ?? "")) throw new HttpError(400, "This message is not signed by Razorpay.");
  const event = paidEvent.safeParse(JSON.parse(req.body.toString("utf8")));
  if (event.success) {
    const { id, order_id, amount, currency } = event.data.payload.payment.entity;
    const order = await ShopOrder.findOne({ razorpayOrderId: order_id });
    if (order && order.total === amount && order.currency === currency) await markPaid(order, id);
  }
  res.json({ ok: true }); // other events need nothing, and an error would make Razorpay send them again
});
