import { createHmac } from "node:crypto";
import nodemailer from "nodemailer";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, inject } from "vitest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { connectDb, disconnectDb } from "../src/config/db.js";
import { Plan, PortfolioItem, Review, Template } from "../src/models/content.js";
import { User } from "../src/models/User.js";
import { plans, portfolio, reviews, templates } from "../src/seed/data.js";
import { drainJobs } from "../src/services/queue.js";
import { useVerifier } from "../src/services/google.js";
import { useTransport } from "../src/services/mailer.js";
import { useGateway, type Payment } from "../src/services/payments.js";

export interface Mail { to: string; subject: string; text: string; html: string; replyTo?: string }
export const mails: Mail[] = [];
export const gatewayCalls: { amount: number; receipt: string }[] = [];
/** What Razorpay knows about each order's payments. */
export const razorpayPayments = new Map<string, Payment[]>();
export const captures: string[] = [];
let app = createApp();

/** Connects this file to its own database and starts every test with only the sample content. */
export function setup(database: string) {
  beforeAll(async () => {
    await connectDb(`${inject("mongoUri")}${database}`);
    const transport = nodemailer.createTransport({ jsonTransport: true });
    transport.use("compile", (mail, done) => {
      const { to, subject, text, html, replyTo } = mail.data;
      mails.push({ to: String(to), subject: String(subject), text: String(text), html: String(html), replyTo: replyTo as string });
      done();
    });
    useTransport(transport as never);
    // "google:<id>:<email>:<name>" stands in for the signed login that Google sends.
    useVerifier(async (credential) => {
      const [kind, id, email, name] = credential.split(":");
      if (kind !== "google") throw new Error("bad signature");
      return { id, email, name };
    });
    useGateway({
      createOrder: async (input) => { gatewayCalls.push(input); return { id: `order_test${gatewayCalls.length}` }; },
      payments: async (orderId) => razorpayPayments.get(orderId) ?? [],
      capture: async (paymentId) => { captures.push(paymentId); return { status: "captured" }; },
    });
  });
  beforeEach(async () => {
    await Promise.all(Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})));
    await Promise.all([Template.create(templates), Plan.create(plans), PortfolioItem.create(portfolio), Review.create(reviews)]);
    mails.length = gatewayCalls.length = captures.length = 0;
    razorpayPayments.clear();
    app = createApp();
  });
  afterAll(disconnectDb);
}

export const agent = () => request.agent(app);
export const customer = { name: "Asha Verma", email: "asha@example.com", phone: "9876543210", password: "a-good-password" };

export async function signedUp(details: Partial<typeof customer> = {}) {
  const client = agent();
  await client.post("/api/auth/signup").send({ ...customer, ...details }).expect(201);
  return client;
}
export async function admin() {
  const client = await signedUp({ email: "admin@example.com" });
  await User.updateOne({ email: "admin@example.com" }, { role: "admin" });
  return client;
}
export const sign = (orderId: string, paymentId: string, secret = "test_key_secret") => createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
/** Runs the emails that are waiting in the queue. */
export const settle = drainJobs;
