import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import bcrypt from "bcrypt";
import RedisMock from "ioredis-mock";
import mongoose from "mongoose";
import { afterEach, expect, it, vi } from "vitest";
import { useRedis } from "../src/config/redis.js";
import { SharedStore } from "../src/middleware/rate-store.js";
import { Review, Template } from "../src/models/content.js";
import { Job } from "../src/models/Job.js";
import { ShopOrder } from "../src/models/ShopOrder.js";
import { User } from "../src/models/User.js";
import { backupDatabase, restoreDatabase } from "../src/ops/backup.js";
import { guard } from "../src/services/breaker.js";
import { cached, forget } from "../src/services/cache.js";
import { handlers } from "../src/services/jobs.js";
import { enqueue } from "../src/services/queue.js";
import { admin, agent, customer, gatewayCalls, mails, settle, setup, signedUp } from "./helpers.js";

setup("production");
afterEach(() => { useRedis(null); vi.restoreAllMocks(); });
const redis = () => new RedisMock() as never;
const order = { items: [{ id: "bars-1", quantity: 1 }], total: 9900, name: customer.name, phone: customer.phone, address: "12 Test Street", city: "Noida", state: "Uttar Pradesh", pin: "201301" };

it.each([["memory", () => null], ["Redis", redis], ["a broken Redis", () => ({ get: async () => { throw new Error("down"); }, incr: async () => { throw new Error("down"); } }) as never]])("caches public lists in %s and shows admin changes at once", async (_name, store) => {
  useRedis(store());
  const boss = await admin(), read = async () => (await agent().get("/api/reviews").expect(200)).body.items.length as number;
  await forget("reviews");
  const before = await read(), find = vi.spyOn(Review, "find");
  expect(await read()).toBe(before);
  if (_name !== "a broken Redis") expect(find).not.toHaveBeenCalled();
  const [item] = (await boss.get("/api/admin/reviews")).body.items;
  await boss.delete(`/api/admin/reviews/${item.id}`).expect(204);
  expect(await read()).toBe(before - 1);
});
it("never keeps an answer that was read before a change", async () => {
  useRedis(redis());
  let value = "old";
  await cached("race", "x", 60, async () => { const seen = value; value = "new"; await forget("race"); return seen; });
  expect(await cached("race", "x", 60, async () => value)).toBe("new");
});
it("shares the attempt limit between copies of the API, and still counts without Redis", async () => {
  const copies = () => [new SharedStore("t"), new SharedStore("t")].map((store) => { store.init({ windowMs: 60_000 } as never); return store; });
  useRedis(redis());
  const [a, b] = copies();
  await a.increment("ip");
  expect((await b.increment("ip")).totalHits).toBe(2);
  useRedis({ incr: async () => { throw new Error("down"); } } as never);
  const [c] = copies();
  await c.increment("ip");
  expect((await c.increment("ip")).totalHits).toBe(2);
});
it("moves an old bcrypt password to Argon2id at login", async () => {
  await User.create({ name: "Old", email: "old@example.com", passwordHash: await bcrypt.hash("an-old-password", 4) });
  const login = (password: string) => agent().post("/api/auth/login").send({ email: "old@example.com", password });
  const stored = async () => (await User.findOne({ email: "old@example.com" }).select("+passwordHash"))!.passwordHash!;
  await login("wrong-password").expect(401);
  expect(await stored()).toMatch(/^\$2b\$/);
  await login("an-old-password").expect(200);
  expect(await stored()).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  await login("an-old-password").expect(200);
  await login("wrong-password").expect(401);
});
it("makes one order when the same request arrives twice", async () => {
  const client = await signedUp(), key = "0123456789abcdef0123";
  const send = (body = order, by = client) => by.post("/api/shop-orders").set("Idempotency-Key", key).send(body);
  const answers = await Promise.all([send(), send()]);
  expect(answers.map(({ status }) => status).sort()).toSatisfy(([a, b]: number[]) => a === 201 && (b === 201 || b === 409));
  const again = await send().expect(201);
  expect(again.body).toEqual(answers.find(({ status }) => status === 201)!.body);
  expect([await ShopOrder.countDocuments(), gatewayCalls.length]).toEqual([1, 1]);
  await send({ ...order, city: "Delhi" }).expect(422);
  const other = await signedUp({ email: "other@example.com" });
  expect((await send(order, other).expect(201)).body.order.id).not.toBe(again.body.order.id); // keys belong to one person
});
it("lets a refused request be corrected under the same key", async () => {
  const client = await signedUp(), send = (body: object) => client.post("/api/shop-orders").set("Idempotency-Key", "0123456789abcdef0123").send(body);
  await send({ ...order, total: 1 }).expect(409);
  await send(order).expect(201);
});
it("sends lists in pages", async () => {
  const client = await signedUp(), user = (await User.findOne())!._id, delivery = { name: "A", email: "a@example.com", phone: "9876543210", address: "12 Test Street", city: "Noida", state: "UP", pin: "201301" };
  const { order: first } = (await client.post("/api/shop-orders").send(order).expect(201)).body;
  const plain = (await ShopOrder.findById(first.id).lean())! as Record<string, unknown>;
  await ShopOrder.deleteMany();
  await ShopOrder.collection.insertMany(Array.from({ length: 25 }, (_, i) => ({ ...plain, _id: new mongoose.Types.ObjectId(), user, delivery, paymentStatus: "paid", orderNumber: `SK-2026-${1000 + i}`, razorpayOrderId: `order_p${i}`, paidAt: new Date(2026, 0, i + 1) })) as never);
  const one = (await client.get("/api/shop-orders")).body, two = (await client.get("/api/shop-orders?page=2")).body;
  expect([one.items.length, two.items.length, one.pages, one.total]).toEqual([20, 5, 2, 25]);
  expect(new Set([...one.items, ...two.items].map(({ id }: { id: string }) => id)).size).toBe(25);
  expect((await client.get("/api/shop-orders?page=-1&limit=99999")).body.items).toHaveLength(25);
});
it("tries a failed email again, once per job, and gives up in the end", async () => {
  const send = vi.spyOn(handlers, "reset-email").mockRejectedValue(new Error("mail is down"));
  await enqueue("reset-email", { email: "a@example.com" });
  await Promise.all([settle(), settle()]);
  expect(send).toHaveBeenCalledTimes(1);
  expect(await Job.findOne()).toMatchObject({ state: "waiting", attempts: 1, lastError: "mail is down" });
  for (let i = 0; i < 5; i++) { await Job.updateMany({}, { runAt: new Date() }); await settle(); }
  expect(await Job.findOne()).toMatchObject({ state: "failed", attempts: 6 });
});
it("never stores a reset link in the queue and answers the same for unknown emails", async () => {
  await signedUp();
  for (const email of [customer.email, "nobody@example.com"]) await agent().post("/api/auth/forgot-password").send({ email }).expect(200);
  expect((await Job.find()).map(({ data }) => Object.keys(data))).toEqual([["email"], ["email"]]);
  await settle();
  expect([mails.length, await Job.countDocuments()]).toEqual([1, 0]);
});
it("stops calling a service that keeps failing, but not because of our own mistakes", async () => {
  const call = vi.fn(async () => { throw new Error("down"); }), viaDown = guard("down", 1);
  for (let i = 0; i < 12; i++) await viaDown(call).catch(() => {});
  expect(call.mock.calls.length).toBeLessThan(8);
  const refuse = vi.fn(async () => { throw new Error("bad request"); }), viaFine = guard("fine", 1, () => true);
  for (let i = 0; i < 12; i++) await expect(viaFine(refuse)).rejects.toThrow("bad request");
  expect(refuse).toHaveBeenCalledTimes(12);
  await expect(guard("slow", 0.05)(() => new Promise(() => {}))).rejects.toThrow(/timed out/i);
});
it("restores a backup exactly, and only into an empty database", async () => {
  await signedUp();
  const folder = await mkdtemp(join(tmpdir(), "backup-test-"));
  try {
    const everything = async () => JSON.stringify([await User.find().select("+passwordHash").lean(), await Template.find().sort({ _id: 1 }).lean()]);
    const before = await everything(), { file, documents } = await backupDatabase(folder, 2);
    expect(documents).toBeGreaterThan(5);
    await expect(restoreDatabase(file)).rejects.toThrow(/already has data/);
    await Promise.all(Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})));
    expect((await restoreDatabase(file)).documents).toBe(documents);
    expect(await everything()).toBe(before);
    expect(await readdir(folder)).toHaveLength(1);
  } finally { await rm(folder, { recursive: true, force: true }); }
});
it("reports readiness, compresses with Brotli, tags requests and hides metrics", async () => {
  await agent().get("/api/ready").expect(200);
  const reply = await agent().get("/api/templates").set("Accept-Encoding", "br").set("X-Request-Id", "bad id\"").buffer(false).expect(200);
  expect(reply.headers["content-encoding"]).toBe("br");
  expect(reply.headers["x-request-id"]).toMatch(/^[\w-]{36}$/);
  await agent().get("/metrics").expect(404);
});
