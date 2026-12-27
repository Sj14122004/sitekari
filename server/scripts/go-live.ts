/**
 * npm run live
 * Sends the secret keys to the hosted API on Vercel, tests the database first, and publishes the API again.
 * Nothing typed here is shown on the screen or saved on this computer.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { emitKeypressEvents } from "node:readline";
import "dotenv/config";
import mongoose from "mongoose";

const SITE = "https://sitekari.vercel.app", DATABASE = "bar";
const fail = (text: string): never => { console.error(`\n${text}`); process.exit(1); };

function vercel(args: string[], input?: string) {
  return new Promise<{ ok: boolean; text: string }>((resolve) => {
    // the value goes through standard input, so it never appears in a command line
    const child = spawn(`npx --yes vercel@latest ${args.join(" ")}`, { shell: true, cwd: `${import.meta.dirname}/..` });
    let text = "";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (part) => { text += part; });
    child.on("close", (code) => resolve({ ok: code === 0, text }));
    child.stdin.end(input);
  });
}
const save = async (name: string, value: string) => {
  const { ok } = await vercel(["env", "add", name, "-e", "production", "--sensitive", "--force", "--yes"], value);
  if (!ok) fail(`Vercel did not accept ${name}. Run "npx vercel login" and try again.`);
  console.info(`  ${name} saved`);
};
/** Reads a line and shows a star for every character. */
function ask(question: string) {
  if (!process.stdin.isTTY) return fail("Run this in a normal terminal window.");
  process.stdout.write(question);
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return new Promise<string>((resolve) => {
    let text = "";
    const onKey = (typed: string | undefined, key: { name?: string; ctrl?: boolean }) => {
      if (key.ctrl && key.name === "c") process.exit(1);
      if (key.name === "return" || key.name === "enter") {
        process.stdin.off("keypress", onKey); process.stdin.setRawMode(false); process.stdin.pause();
        process.stdout.write("\n"); resolve(text.trim());
      } else if (key.name === "backspace") { if (text) { text = text.slice(0, -1); process.stdout.write("\b \b"); } }
      else if (typed && !key.ctrl && typed >= " ") { text += typed; process.stdout.write("*"); }
    };
    process.stdin.on("keypress", onKey);
  });
}

const saved = process.env.MONGODB_URI ?? "";
let address = saved.startsWith("mongodb+srv://") ? saved : await ask("Paste the NEW MongoDB Atlas connection string, then press Enter: ");
if (!/^mongodb\+srv:\/\/[^:/@]+:[^@]+@[^/?]+/.test(address)) fail("That is not an Atlas address. It looks like mongodb+srv://name:password@cluster0.xxxxx.mongodb.net/");
if (/<[^>]+>/.test(address)) fail("Replace <db_password> in the address with your real password.");
address = address.replace(/^(mongodb\+srv:\/\/[^/?]+)\/?(?=\?|$)/, `$1/${DATABASE}`);

console.info("\nTesting the database...");
try {
  await mongoose.connect(address, { serverSelectionTimeoutMS: 15_000 });
  console.info(`  Connected to the database "${mongoose.connection.db!.databaseName}"`);
  await mongoose.disconnect();
} catch (error) {
  const text = error instanceof Error ? error.message : "";
  fail(/auth/i.test(text) ? "Atlas refused the name or password. Check them in Atlas, under Database Access."
    : "Atlas could not be reached. In Atlas, open Network Access and allow 0.0.0.0/0 (Vercel has no fixed address), wait a minute and try again.");
}

console.info("\nSaving the keys on Vercel...");
await save("MONGODB_URI", address);
const { text: existing } = await vercel(["env", "ls", "production"]);
if (!/\bJWT_SECRET\b/.test(existing)) await save("JWT_SECRET", randomBytes(48).toString("base64url")); // keeps people logged in on later runs
for (const name of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET", "GOOGLE_CLIENT_ID", "GMAIL_USER", "GMAIL_APP_PASSWORD", "ENQUIRY_TO"]) {
  if (process.env[name]) await save(name, process.env[name]);
}

console.info("\nPublishing the API. This takes about a minute...");
if (!(await vercel(["deploy", "--prod", "--yes"])).ok) fail("The API could not be published. Tell Claude about it.");
const answer = await fetch(`${SITE}/api/ready`, { signal: AbortSignal.timeout(40_000) }).catch(() => null);
if (!answer?.ok) fail("The keys are saved, but the live API does not reach the database yet. In Atlas, check that Network Access allows 0.0.0.0/0.");
console.info(`\nDone. Login works at ${SITE}/login`);
process.exit(0);
