import { describe, expect, it } from "vitest";
import { Enquiry, Subscriber } from "../src/models/Enquiry.js";
import { agent, mails, settle, setup } from "./helpers.js";

setup("public");
const names = (items: { name: string }[]) => items.map((item) => item.name);
const quote = { name: "Ravi", email: "ravi@example.com", phone: "+91 98765 43210", businessType: "Bakery", websiteType: "Online Store", budget: "Not sure yet", message: "I need a site for my bakery." };

describe("templates", () => {
  it("lists all eight, newest first, with their categories", async () => {
    const { body } = await agent().get("/api/templates").expect(200);
    expect(body.items).toHaveLength(8);
    expect(body.items[0].name).toBe("Drape");
    expect(body.categories).toEqual(["Clinic", "Clothing Store", "Gym", "Photographer", "Real Estate", "Restaurant", "Salon", "School"]);
    expect(body.items[0]).toHaveProperty("id");
    expect(body.items[0]).not.toHaveProperty("_id");
  });
  it("sorts by price both ways", async () => {
    const up = (await agent().get("/api/templates?sort=price-asc")).body.items.map((item: { price: number }) => item.price);
    const down = (await agent().get("/api/templates?sort=price-desc")).body.items.map((item: { price: number }) => item.price);
    expect(up).toEqual([...up].sort((a: number, b: number) => a - b));
    expect(down).toEqual([...up].reverse());
  });
  it("searches, filters and combines both", async () => {
    expect(names((await agent().get("/api/templates?q=GYM")).body.items)).toEqual(["Barbell"]);
    expect(names((await agent().get("/api/templates?category=Clinic")).body.items)).toEqual(["Steady"]);
    expect((await agent().get("/api/templates?q=gym&category=Clinic")).body.items).toEqual([]);
  });
  it("treats special characters in a search as plain text", async () => {
    expect((await agent().get("/api/templates?q=.*").expect(200)).body.items).toEqual([]);
    expect((await agent().get("/api/templates?q=(((").expect(200)).body.items).toEqual([]);
    expect((await agent().get("/api/templates?category[$ne]=x").expect(200)).body.items).toHaveLength(8);
  });
  it("returns one template or a 404", async () => {
    expect((await agent().get("/api/templates/barbell-gym").expect(200)).body.item.price).toBe(3999);
    await agent().get("/api/templates/nothing-here").expect(404);
  });
});

it("lists plans in order, and portfolio and reviews", async () => {
  expect((await agent().get("/api/plans")).body.items.map((plan: { name: string; price: number }) => [plan.name, plan.price])).toEqual([["Basic", 4999], ["Standard", 9999], ["Premium", 19999]]);
  const projects = (await agent().get("/api/portfolio")).body.items;
  expect(projects).toHaveLength(6);
  expect(projects.every((project: { isSample: boolean }) => project.isSample)).toBe(true);
  const reviews = (await agent().get("/api/reviews")).body.items;
  expect(reviews.every((review: { isPlaceholder: boolean }) => review.isPlaceholder)).toBe(true);
});

describe("enquiries", () => {
  it("saves a quote request and emails the owner", async () => {
    await agent().post("/api/enquiries/quote").send(quote).expect(201);
    expect(await Enquiry.findOne()).toMatchObject({ type: "quote", name: "Ravi", businessType: "Bakery", status: "New" });
    await settle();
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({ to: "owner@example.com", replyTo: "ravi@example.com", subject: "Quote request from Ravi" });
    expect(mails[0].text).toContain("I need a site for my bakery.");
  });
  it("saves a contact message and escapes HTML in the email", async () => {
    await agent().post("/api/enquiries/contact").send({ name: "Ravi", email: "ravi@example.com", message: "<img src=x onerror=alert(1)> hello" }).expect(201);
    await settle();
    expect(mails[0].html).not.toContain("<img");
  });
  it("explains every wrong field and saves nothing", async () => {
    const { body } = await agent().post("/api/enquiries/quote").send({ ...quote, name: " ", email: "ravi@", phone: "12", message: "hi" }).expect(400);
    expect(Object.keys(body.fields).sort()).toEqual(["email", "message", "name", "phone"]);
    await agent().post("/api/enquiries/contact").send({ email: { $gt: "" } }).expect(400);
    expect(await Enquiry.countDocuments()).toBe(0);
  });
  it("ignores fields a visitor should not set", async () => {
    await agent().post("/api/enquiries/quote").send({ ...quote, status: "Closed" }).expect(201);
    expect((await Enquiry.findOne())!.status).toBe("New");
  });
  it("stops repeated sending", async () => {
    const client = agent();
    for (let i = 0; i < 10; i++) await client.post("/api/newsletter").send({ email: `person${i}@example.com` }).expect(201);
    await client.post("/api/newsletter").send({ email: "one-more@example.com" }).expect(429);
  });
});

it("saves a newsletter email once", async () => {
  await agent().post("/api/newsletter").send({ email: "Reader@Example.com" }).expect(201);
  await agent().post("/api/newsletter").send({ email: "reader@example.com" }).expect(201);
  expect((await Subscriber.find()).map((item) => item.email)).toEqual(["reader@example.com"]);
  await agent().post("/api/newsletter").send({ email: "nope" }).expect(400);
});

describe("protection", () => {
  it("lets only the website read answers and send changes", async () => {
    const mine = await agent().get("/api/plans").set("Origin", "http://localhost:3100");
    expect(mine.headers["access-control-allow-origin"]).toBe("http://localhost:3100");
    const other = await agent().get("/api/plans").set("Origin", "https://elsewhere.example");
    expect(other.headers["access-control-allow-origin"]).toBe("http://localhost:3100");
    await agent().post("/api/newsletter").set("Origin", "https://elsewhere.example").send({ email: "a@example.com" }).expect(403);
  });
  it("sends security headers and clean errors", async () => {
    const { headers } = await agent().get("/api/health").expect(200);
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-powered-by"]).toBeUndefined();
    await agent().get("/api/unknown").expect(404);
    await agent().post("/api/newsletter").set("Content-Type", "application/json").send("{bad").expect(400);
  });
});
