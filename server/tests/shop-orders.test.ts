import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { findProduct } from "../src/catalog.js";
import { ShopOrder } from "../src/models/ShopOrder.js";
import { agent, captures, customer, gatewayCalls, mails, razorpayPayments, settle, setup, sign, signedUp } from "./helpers.js";

setup("shop-orders");
type Client = ReturnType<typeof agent>;
const basket = { items: [{ id: "bars-1", quantity: 2 }, { id: "pack-0-1-4", quantity: 1 }, { id: "butter-0", quantity: 1 }], total: 79600 };
const address = { name: customer.name, phone: customer.phone, address: "12 Test Street", city: "Noida", state: "Uttar Pradesh", pin: "201301" };
const place = (client: Client, change: object = {}) => client.post("/api/shop-orders").send({ ...basket, ...address, ...change });
const paid = (orderId: string, change: object = {}) => razorpayPayments.set(orderId, [{ id: "pay_1", status: "captured", amount: 79600, currency: "INR", ...change }]);
const confirm = (client: Client, id: string, orderId: string, signature = sign(orderId, "pay_1")) =>
  client.post(`/api/shop-orders/${id}/verify`).send({ razorpay_order_id: orderId, razorpay_payment_id: "pay_1", razorpay_signature: signature });

it("works out the price itself and asks Razorpay for rupees", async () => {
  const { body } = await place(await signedUp()).expect(201);
  expect(body.payment).toMatchObject({ amount: 79600, currency: "INR" });
  expect(gatewayCalls[0]).toMatchObject({ amount: 796 });
  expect(body.order).toMatchObject({ total: 79600, paymentStatus: "pending", delivery: { city: "Noida", email: customer.email } });
  expect(body.order).not.toHaveProperty("razorpayOrderId");
});
it("refuses a changed total, unknown products, bad quantities, repeated lines and bad addresses", async () => {
  await place(agent()).expect(401);
  const client = await signedUp();
  await place(client, { total: 1 }).expect(409);
  for (const id of ["bars-9", "pack-0-1-9", "constructor", "__proto__"]) await place(client, { items: [{ id, quantity: 1 }] }).expect(409);
  for (const quantity of [0, -1, 1.5, 21]) await place(client, { items: [{ id: "bars-1", quantity }] }).expect(400);
  await place(client, { items: [], total: 0 }).expect(400);
  await place(client, { items: [{ id: "bars-1", quantity: 1 }, { id: "bars-1", quantity: 1 }], total: 19800 }).expect(400);
  expect((await place(client, { pin: "12", city: "" }).expect(400)).body.fields).toMatchObject({ pin: expect.any(String), city: expect.any(String) });
  expect(await ShopOrder.countDocuments()).toBe(0);
});
it("continues an unpaid order with the new address, but not a paid one", async () => {
  const client = await signedUp(), first = (await place(client)).body, again = (await place(client, { city: "Delhi" })).body;
  expect(again.order).toMatchObject({ id: first.order.id, delivery: { city: "Delhi" } });
  paid(first.payment.orderId);
  await confirm(client, first.order.id, first.payment.orderId).expect(200);
  expect((await place(client)).body.order.id).not.toBe(first.order.id);
});
it("is paid only with a genuine signature, and emails once", async () => {
  const client = await signedUp(), { order, payment } = (await place(client)).body;
  await confirm(client, order.id, payment.orderId, sign(payment.orderId, "pay_1", "wrong")).expect(400);
  expect((await client.get("/api/shop-orders")).body.items).toEqual([]);
  await confirm(client, order.id, payment.orderId).expect(400); // Razorpay has no such payment
  paid(payment.orderId, { amount: 100 });
  await confirm(client, order.id, payment.orderId).expect(400);
  paid(payment.orderId);
  const answers = await Promise.all([confirm(client, order.id, payment.orderId), confirm(client, order.id, payment.orderId)]);
  for (const answer of answers) expect(answer.body.order).toMatchObject({ paymentStatus: "paid", orderNumber: expect.stringMatching(/^SK-\d{4}-\d{4}$/) });
  await settle();
  expect(mails).toHaveLength(1);
  expect(mails[0].text).toContain("2 x Berry Oat, Rs 198");
  expect((await client.get("/api/shop-orders")).body.items).toHaveLength(1);
});
it("keeps orders private", async () => {
  const { order, payment } = (await place(await signedUp())).body, stranger = await signedUp({ email: "other@example.com" });
  await stranger.get(`/api/shop-orders/${order.id}`).expect(404);
  await confirm(stranger, order.id, payment.orderId).expect(404);
});
it("has the same prices as the website", () => {
  const source = readFileSync(new URL("../../client/lib/products.ts", import.meta.url), "utf8");
  const constant = (name: string) => Number(new RegExp(`${name} = (\\d+)`).exec(source)![1]);
  expect(findProduct("bars-0")!.price).toBe(constant("BAR_PRICE"));
  expect(findProduct("pack-0-1-2")!.price).toBe(constant("PACK_PRICE"));
  const made = [...source.matchAll(/\[([\d, ]+)\]\.map\(make\("(\w+)", ".*?", ".*?", (\d+)\)\)/g)].flatMap(([, flavours, type, price]) => flavours.split(",").map((f) => [`${type}-${f.trim()}`, Number(price)] as const));
  const single = [...source.matchAll(/id: "([\w-]+)", type: .*?price: (\d+)/g)].map(([, id, price]) => [id, Number(price)] as const);
  expect(made.length + single.length).toBe(11);
  for (const [id, price] of [...made, ...single]) expect(findProduct(id)?.price, id).toBe(price);
});
it("collects a payment that was only approved", async () => {
  const client = await signedUp(), { order, payment } = (await place(client)).body;
  paid(payment.orderId, { status: "authorized" });
  expect((await confirm(client, order.id, payment.orderId).expect(200)).body.order.paymentStatus).toBe("paid");
  expect(captures).toEqual(["pay_1"]);
});
it("never asks for money twice when the confirmation was lost", async () => {
  const client = await signedUp(), { order, payment } = (await place(client)).body;
  paid(payment.orderId);
  expect((await place(client).expect(200)).body).toMatchObject({ payment: null, order: { id: order.id, paymentStatus: "paid" } });
});
it("confirms from a signed Razorpay message, once, and refuses forged ones", async () => {
  const client = await signedUp(), { order, payment } = (await place(client)).body;
  const event = (amount: number) => JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: payment.orderId, amount, currency: "INR" } } } });
  const tell = (body: string, secret = "test_webhook_secret") => agent().post("/api/razorpay-webhook").set("content-type", "application/json").set("x-razorpay-signature", createHmac("sha256", secret).update(body).digest("hex")).send(body);
  const status = async () => (await client.get(`/api/shop-orders/${order.id}`)).body.item.paymentStatus;
  await tell(event(79600), "wrong").expect(400);
  await agent().post("/api/razorpay-webhook").set("content-type", "application/json").send(event(79600)).expect(400);
  await tell(event(100)).expect(200);
  await tell(JSON.stringify({ event: "refund.created", payload: {} })).expect(200);
  expect(await status()).toBe("pending");
  await tell(event(79600)).expect(200);
  await tell(event(79600)).expect(200);
  await settle();
  expect(await status()).toBe("paid");
  expect(mails).toHaveLength(1);
});
