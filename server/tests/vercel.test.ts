import { createServer, type Server } from "node:http";
import request from "supertest";
import { afterAll, beforeAll, expect, inject, it, vi } from "vitest";

let server: Server;
beforeAll(async () => {
  vi.resetModules();
  process.env.MONGODB_URI = `${inject("mongoUri")}vercel`;
  const { default: handler } = await import("../src/vercel.js");
  server = createServer((req, res) => void handler(req, res)).listen(0);
});
afterAll(async () => { server.close(); await (await import("../src/config/db.js")).disconnectDb(); });

it("connects by itself, logs people in and runs the waiting emails after the answer", async () => {
  const client = request.agent(server), person = { name: "Asha", email: "asha@example.com", password: "a-good-password" };
  await client.get("/api/ready").expect(200);
  const { Product } = await import("../src/models/Product.js"), { addSampleProducts } = await import("../src/seed/products.js");
  expect(await Product.countDocuments()).toBe(16);
  await Product.updateOne({ _id: "bars-0" }, { price: 5000 });
  await addSampleProducts(); // leaves a filled database alone
  expect((await Product.findById("bars-0"))?.price).toBe(5000);
  expect(await Product.countDocuments()).toBe(16);
  await client.post("/api/auth/signup").send(person).expect(201);
  expect((await client.get("/api/auth/me").expect(200)).body.user.email).toBe(person.email);
  await client.post("/api/auth/forgot-password").send({ email: person.email }).expect(200);
  const { Job: Live } = await import("../src/models/Job.js");
  await vi.waitFor(async () => expect(await Live.countDocuments()).toBe(0), 5000);
});
