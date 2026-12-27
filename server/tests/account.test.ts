import { describe, expect, it } from "vitest";
import { User } from "../src/models/User.js";
import { agent, customer, mails, settle, setup, signedUp } from "./helpers.js";

setup("account");

describe("sign up and login", () => {
  it("creates an account, hashes the password and logs in with an httpOnly cookie", async () => {
    const client = agent();
    const response = await client.post("/api/auth/signup").send(customer).expect(201);
    expect(response.body.user).toMatchObject({ email: customer.email, role: "customer" });
    expect(JSON.stringify(response.body)).not.toContain("password");
    expect(response.headers["set-cookie"][0]).toMatch(/sitekari_session=.+HttpOnly; SameSite=Lax/);
    const saved = await User.findOne().select("+passwordHash");
    expect(saved!.passwordHash).toMatch(/^\$argon2id\$/);
    expect((await client.get("/api/auth/me")).body.user.name).toBe(customer.name);
  });
  it("never lets a visitor make themselves an admin", async () => {
    const { body } = await agent().post("/api/auth/signup").send({ ...customer, role: "admin" }).expect(201);
    expect(body.user.role).toBe("customer");
  });
  it("refuses a second account, a short password and wrong logins", async () => {
    await signedUp();
    expect((await agent().post("/api/auth/signup").send({ ...customer, email: "ASHA@example.com" }).expect(409)).body.fields.email).toBeTruthy();
    await agent().post("/api/auth/signup").send({ ...customer, email: "b@example.com", password: "short" }).expect(400);
    const wrong = await agent().post("/api/auth/login").send({ email: customer.email, password: "not-the-password" }).expect(401);
    const unknown = await agent().post("/api/auth/login").send({ email: "nobody@example.com", password: "not-the-password" }).expect(401);
    expect(unknown.body.message).toBe(wrong.body.message);
    await agent().post("/api/auth/login").send({ email: { $ne: "" }, password: { $ne: "" } }).expect(400);
  });
  it("logs in and out", async () => {
    await signedUp();
    const client = agent();
    await client.post("/api/auth/login").send(customer).expect(200);
    await client.post("/api/auth/logout").expect(204);
    expect((await client.get("/api/auth/me")).body.user).toBeNull();
  });
  it("ignores a forged cookie", async () => {
    expect((await agent().get("/api/auth/me").set("Cookie", "sitekari_session=abc.def.ghi")).body.user).toBeNull();
  });
  it("slows down password guessing", async () => {
    const client = agent();
    for (let i = 0; i < 20; i++) await client.post("/api/auth/login").send({ email: "x@example.com" }).expect(400);
    await client.post("/api/auth/login").send(customer).expect(429);
  });
});

describe("Google login", () => {
  const google = (id = "g1", email = customer.email) => ({ credential: `google:${id}:${email}:Asha Verma` });
  it("creates an account the first time and finds it the next time", async () => {
    const client = agent();
    const first = await client.post("/api/auth/google").send(google()).expect(200);
    expect(first.body).toMatchObject({ passwordRemoved: false, user: { email: customer.email, name: "Asha Verma", role: "customer", phone: "" } });
    expect((await client.get("/api/auth/me")).body.user.id).toBe(first.body.user.id);
    expect((await agent().post("/api/auth/google").send(google()).expect(200)).body.user.id).toBe(first.body.user.id);
    expect(await User.countDocuments()).toBe(1);
    // there is no password to guess on such an account
    await agent().post("/api/auth/login").send({ email: customer.email, password: "anything-at-all" }).expect(401);
  });
  it("ends a password that was set without proving the email address", async () => {
    const stranger = await signedUp();
    expect((await agent().post("/api/auth/google").send(google()).expect(200)).body.passwordRemoved).toBe(true);
    expect((await stranger.get("/api/auth/me")).body.user).toBeNull();
    await agent().post("/api/auth/login").send(customer).expect(401);
    expect(await User.countDocuments()).toBe(1);
  });
  it("keeps a password that was set through an emailed link", async () => {
    await signedUp();
    await agent().post("/api/auth/forgot-password").send({ email: customer.email }).expect(200);
    await settle();
    const token = /token=([a-f0-9]{64})/.exec(mails[0].text)![1];
    await agent().post("/api/auth/reset-password").send({ token, password: "a-brand-new-one" }).expect(200);
    expect((await agent().post("/api/auth/google").send(google()).expect(200)).body.passwordRemoved).toBe(false);
    await agent().post("/api/auth/login").send({ email: customer.email, password: "a-brand-new-one" }).expect(200);
  });
  it("refuses bad logins and a second Google account for the same email", async () => {
    await agent().post("/api/auth/google").send({ credential: "forged" }).expect(401);
    await agent().post("/api/auth/google").send({}).expect(400);
    await agent().post("/api/auth/google").send(google()).expect(200);
    await agent().post("/api/auth/google").send(google("g2")).expect(409);
  });
});

it("signs up without a phone number", async () => {
  const { name, email, password } = customer;
  expect((await agent().post("/api/auth/signup").send({ name, email, password }).expect(201)).body.user.phone).toBe("");
  await agent().post("/api/auth/signup").send({ name, email: "b@example.com", password, phone: "12" }).expect(400);
});

describe("forgot password", () => {
  const linkToken = () => /token=([a-f0-9]{64})/.exec(mails[0].text)![1];
  it("emails a link that works once and logs out old sessions", async () => {
    const oldSession = await signedUp();
    await agent().post("/api/auth/forgot-password").send({ email: customer.email }).expect(200);
    await settle();
    const token = linkToken();
    expect((await User.findOne().select("+resetTokenHash"))!.resetTokenHash).not.toBe(token);
    await agent().post("/api/auth/reset-password").send({ token, password: "a-brand-new-one" }).expect(200);
    await agent().post("/api/auth/reset-password").send({ token, password: "again-with-same" }).expect(400);
    expect((await oldSession.get("/api/auth/me")).body.user).toBeNull();
    await agent().post("/api/auth/login").send(customer).expect(401);
    await agent().post("/api/auth/login").send({ email: customer.email, password: "a-brand-new-one" }).expect(200);
  });
  it("gives the same answer for unknown emails and refuses expired links", async () => {
    await signedUp();
    const known = await agent().post("/api/auth/forgot-password").send({ email: customer.email });
    const unknown = await agent().post("/api/auth/forgot-password").send({ email: "nobody@example.com" });
    expect(unknown.body).toEqual(known.body);
    await settle();
    expect(mails).toHaveLength(1);
    await User.updateOne({}, { resetTokenExpires: new Date(Date.now() - 1000) });
    await agent().post("/api/auth/reset-password").send({ token: linkToken(), password: "a-brand-new-one" }).expect(400);
  });
});

it("updates the profile but not the email or role", async () => {
  const client = await signedUp();
  const { body } = await client.patch("/api/auth/profile").send({ name: "Asha V", phone: "9000000000", email: "new@example.com", role: "admin" }).expect(200);
  expect(body.user).toMatchObject({ name: "Asha V", phone: "9000000000", email: customer.email, role: "customer" });
  await agent().patch("/api/auth/profile").send({ name: "X", phone: "9000000000" }).expect(401);
});
