import { describe, expect, it } from "vitest";
import { Plan } from "../src/models/content.js";
import { Enquiry } from "../src/models/Enquiry.js";
import { Order } from "../src/models/Order.js";
import { useGateway } from "../src/services/payments.js";
import { admin, agent, customer, gatewayCalls, mails, settle, setup, sign, signedUp } from "./helpers.js";

setup("orders");
const buyer = { name: customer.name, phone: customer.phone };
const place = (client: ReturnType<typeof agent>, slug = "standard", itemType = "plan") => client.post("/api/orders").send({ itemType, slug, ...buyer });
const confirm = (client: ReturnType<typeof agent>, id: string, orderId: string, signature = sign(orderId, "pay_1")) =>
  client.post(`/api/orders/${id}/verify`).send({ razorpay_order_id: orderId, razorpay_payment_id: "pay_1", razorpay_signature: signature });

describe("checkout", () => {
  it("takes the price from the database, in paise, and ignores one sent by the browser", async () => {
    const client = await signedUp();
    const { body } = await client.post("/api/orders").send({ itemType: "plan", slug: "standard", ...buyer, amount: 1, price: 1 }).expect(201);
    expect(body.payment).toMatchObject({ keyId: "rzp_test_example", amount: 999900, currency: "INR" });
    expect(body.order).toMatchObject({ amount: 9999, itemName: "Standard plan", paymentStatus: "pending" });
    expect(gatewayCalls[0].amount).toBe(9999);
    expect((await place(client, "drape-store", "template").expect(201)).body.order).toMatchObject({ amount: 9999, itemName: "Drape template" });
  });
  it("needs a login and a real item", async () => {
    await place(agent()).expect(401);
    const client = await signedUp();
    await place(client, "imaginary").expect(404);
    await client.post("/api/orders").send({ itemType: "gift", slug: "standard", ...buyer }).expect(400);
  });
  it("continues an unpaid order instead of adding a second one", async () => {
    const client = await signedUp();
    const first = (await place(client)).body, second = (await place(client)).body;
    expect(second.order.id).toBe(first.order.id);
    await Plan.updateOne({ slug: "standard" }, { price: 8888 });
    expect((await place(client)).body.order).toMatchObject({ amount: 8888 });
    expect(await Order.countDocuments()).toBe(2);
  });
  it("marks an order paid only with a genuine signature", async () => {
    const client = await signedUp();
    const { order, payment } = (await place(client)).body;
    await confirm(client, order.id, payment.orderId, sign(payment.orderId, "pay_1", "wrong_secret")).expect(400);
    await confirm(client, order.id, payment.orderId, "not-hex").expect(400);
    await confirm(client, order.id, "order_other", sign("order_other", "pay_1")).expect(404);
    expect((await Order.findOne())!.paymentStatus).toBe("pending");

    const { body } = await confirm(client, order.id, payment.orderId).expect(200);
    expect(body.order).toMatchObject({ paymentStatus: "paid", projectStatus: "Order received", razorpayPaymentId: "pay_1" });
    expect(body.order.invoiceNumber).toMatch(/^SK-\d{4}-0001$/);
    expect(body.order).not.toHaveProperty("razorpayOrderId");
  });
  it("confirms and emails once, even when the confirmation arrives twice together", async () => {
    const client = await signedUp();
    const { order, payment } = (await place(client)).body;
    const answers = await Promise.all([confirm(client, order.id, payment.orderId), confirm(client, order.id, payment.orderId)]);
    expect(answers.map((answer) => answer.body.order.invoiceNumber)).toEqual([answers[0].body.order.invoiceNumber, answers[0].body.order.invoiceNumber]);
    await confirm(client, order.id, payment.orderId).expect(200);
    await settle();
    expect(mails.map((mail) => mail.subject)).toEqual(["Order confirmed: Standard plan"]);
    expect(mails[0].to).toBe(customer.email);
  });
  it("keeps orders private to their owner", async () => {
    const owner = await signedUp(), stranger = await signedUp({ email: "other@example.com" });
    const { order, payment } = (await place(owner)).body;
    await stranger.get(`/api/orders/${order.id}`).expect(404);
    await confirm(stranger, order.id, payment.orderId).expect(404);
    expect((await stranger.get("/api/orders")).body.items).toEqual([]);
    expect((await owner.get("/api/orders")).body.items).toHaveLength(1);
    await owner.get("/api/orders/not-an-id").expect(404);
  });
  it("saves nothing when the payment service fails", async () => {
    const client = await signedUp();
    useGateway({ createOrder: async () => { throw new Error("offline"); } });
    await place(client).expect(500);
    useGateway({ createOrder: async () => ({ id: `order_${Math.random()}` }) });
    expect(await Order.countDocuments()).toBe(0);
  });
});

describe("admin", () => {
  it("is closed to visitors and customers on every route", async () => {
    const shopper = await signedUp();
    for (const path of ["templates", "plans", "portfolio", "reviews", "enquiries", "orders"]) {
      await agent().get(`/api/admin/${path}`).expect(401);
      await shopper.get(`/api/admin/${path}`).expect(403);
    }
    await shopper.post("/api/admin/reviews").send({ name: "A", business: "B", text: "C" }).expect(403);
    await shopper.delete("/api/admin/plans/000000000000000000000000").expect(403);
  });
  it("adds, edits and deletes each kind of content", async () => {
    const boss = await admin();
    const samples: Record<string, [object, object]> = {
      templates: [{ name: "Bloom", slug: "bloom", category: "Florist", price: 4200, description: "For florists", image: "/images/x.webp" }, { price: 4300 }],
      plans: [{ name: "Mini", slug: "mini", price: 999, summary: "One page", comparison: [{ label: "Pages", value: "1" }] }, { price: 1099 }],
      portfolio: [{ title: "New site", businessType: "Cafe", category: "Business Website", description: "A cafe", image: "https://example.com/a.jpg", liveUrl: "https://example.com" }, { title: "Changed" }],
      reviews: [{ name: "Meena", business: "Meena Tailors", text: "Placeholder", isPlaceholder: true }, { text: "Changed" }],
    };
    for (const [path, [item, change]] of Object.entries(samples)) {
      const before = (await boss.get(`/api/admin/${path}`)).body.items.length;
      const { id } = (await boss.post(`/api/admin/${path}`).send(item).expect(201)).body.item;
      expect((await boss.put(`/api/admin/${path}/${id}`).send({ ...item, ...change }).expect(200)).body.item).toMatchObject(change);
      expect((await agent().get(`/api/${path}`)).body.items).toHaveLength(before + 1);
      await boss.delete(`/api/admin/${path}/${id}`).expect(204);
      await boss.delete(`/api/admin/${path}/${id}`).expect(404);
      expect((await boss.get(`/api/admin/${path}`)).body.items).toHaveLength(before);
    }
  });
  it("refuses unsafe links, bad prices and repeated addresses", async () => {
    const boss = await admin();
    const item = { name: "Bloom", slug: "bloom", category: "Florist", price: 4200, description: "x", image: "/a.webp" };
    expect((await boss.post("/api/admin/templates").send({ ...item, previewUrl: "javascript:alert(1)" }).expect(400)).body.fields.previewUrl).toBeTruthy();
    expect((await boss.post("/api/admin/templates").send({ ...item, image: "//evil.example/a.png" }).expect(400)).body.fields.image).toBeTruthy();
    await boss.post("/api/admin/templates").send({ ...item, price: -5 }).expect(400);
    expect((await boss.post("/api/admin/templates").send({ ...item, slug: "drape-store" }).expect(409)).body.fields.slug).toBeTruthy();
  });
  it("moves enquiries between New, Contacted and Closed", async () => {
    const boss = await admin();
    const enquiry = await Enquiry.create({ type: "contact", name: "R", email: "r@example.com", message: "Hello there" });
    expect((await boss.get("/api/admin/enquiries")).body.items[0].status).toBe("New");
    for (const status of ["Contacted", "Closed", "New"]) expect((await boss.patch(`/api/admin/enquiries/${enquiry.id}`).send({ status }).expect(200)).body.item.status).toBe(status);
    await boss.patch(`/api/admin/enquiries/${enquiry.id}`).send({ status: "Lost" }).expect(400);
  });
  it("updates project status on paid orders and the customer sees it", async () => {
    const boss = await admin(), client = await signedUp();
    const { order, payment } = (await place(client)).body;
    await boss.patch(`/api/admin/orders/${order.id}`).send({ projectStatus: "In design" }).expect(409);
    await confirm(client, order.id, payment.orderId).expect(200);
    await boss.patch(`/api/admin/orders/${order.id}`).send({ projectStatus: "In design" }).expect(200);
    expect((await client.get(`/api/orders/${order.id}`)).body.item.projectStatus).toBe("In design");
  });
});
