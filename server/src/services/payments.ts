import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { env } from "../config/env.js";
import { log } from "../config/log.js";
import { guard } from "./breaker.js";
import { HttpError } from "../middleware/errors.js";

/** amounts are in whole rupees */
interface PaymentInput { amount: number; receipt: string }
/** One attempt to pay an order. amount is in paise, as Razorpay counts. */
export interface Payment { id: string; status: string; amount: number; currency: string }
export interface PaymentGateway {
  createOrder(input: PaymentInput): Promise<{ id: string }>;
  payments(orderId: string): Promise<Payment[]>;
  capture(paymentId: string, amount: number, currency: string): Promise<{ status: string }>;
}

export const paymentsReady = () => Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

/** A 4xx answer means that we asked for something wrong, not that Razorpay is down. */
const viaRazorpay = guard("razorpay", 10, (error) => { const status = Number((error as { statusCode?: number })?.statusCode); return status >= 400 && status < 500 && status !== 429; });
async function ask<T>(run: (client: Razorpay) => Promise<T>, problem: string) {
  try {
    return await viaRazorpay(() => run(new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET })));
  } catch (error) {
    log.error({ err: error }, "Razorpay did not answer a request");
    throw new HttpError(502, problem);
  }
}
const UNCHECKED = "The payment service is not answering, so we could not check your payment. Please try again in a minute.";
const razorpay: PaymentGateway = {
  createOrder: ({ amount, receipt }) => ask((client) => client.orders.create({ amount: Math.round(amount * 100), currency: "INR", receipt }), "The payment service is not answering. You have not been charged. Please try again."),
  payments: (orderId) => ask(async (client) => (await client.orders.fetchPayments(orderId)).items.map(({ id, status, amount, currency }) => ({ id, status, amount: Number(amount), currency })), UNCHECKED),
  capture: (paymentId, amount, currency) => ask((client) => client.payments.capture(paymentId, amount, currency), UNCHECKED),
};
let gateway = razorpay;
/** Lets the tests run without calling Razorpay. */
export const useGateway = (next: Partial<PaymentGateway> | null) => { gateway = { ...razorpay, ...next }; };

export function createPaymentOrder(input: PaymentInput) {
  if (!paymentsReady()) throw new HttpError(503, "Online payment is not set up yet. Contact us and we will help you place the order.");
  return gateway.createOrder(input);
}

/**
 * Asks Razorpay whether an order has been paid in full, and returns that payment's id or null.
 * A payment that is only approved is collected here: Razorpay gives back approved money that nobody collects.
 */
export async function findPayment(orderId: string, amount: number, currency: string, paymentId?: string) {
  const payments = (await gateway.payments(orderId)).filter((payment) => payment.amount === amount && payment.currency === currency && (!paymentId || payment.id === paymentId));
  const captured = payments.find(({ status }) => status === "captured");
  if (captured) return captured.id;
  const approved = payments.find(({ status }) => status === "authorized");
  if (!approved) return null;
  return (await gateway.capture(approved.id, amount, currency)).status === "captured" ? approved.id : null;
}

function isSigned(text: string | Buffer, signature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(text).digest();
  const received = Buffer.from(signature, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}
/** Razorpay signs "order|payment" with the secret key, so only a real payment can pass this check. */
export const isGenuinePayment = (orderId: string, paymentId: string, signature: string) => isSigned(`${orderId}|${paymentId}`, signature, env.RAZORPAY_KEY_SECRET);
/** Messages from Razorpay's servers are signed with their own secret, over the exact bytes they sent. */
export const isGenuineWebhook = (body: Buffer, signature: string) => isSigned(body, signature, env.RAZORPAY_WEBHOOK_SECRET);
