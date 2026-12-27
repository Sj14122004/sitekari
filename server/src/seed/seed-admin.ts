import { connectDb, disconnectDb } from "../config/db.js";
import { User } from "../models/User.js";
import { hashPassword } from "../services/passwords.js";
import { signupSchema } from "../validation.js";

/** Creates the first admin from ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in server/.env. */
const parsed = signupSchema.omit({ phone: true }).safeParse({ name: process.env.ADMIN_NAME, email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
if (!parsed.success) {
  console.error("Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in server/.env first:");
  for (const issue of parsed.error.issues) console.error(`  ${String(issue.path[0]).toUpperCase()}: ${issue.message}`);
  process.exit(1);
}
const { name, email, password } = parsed.data;

await connectDb();
const existing = await User.findOne({ email });
if (existing) {
  existing.role = "admin";
  await existing.save();
  console.info(`${email} already has an account. It is an admin, and its password was not changed.`);
} else {
  await User.create({ name, email, role: "admin", passwordHash: await hashPassword(password) });
  console.info(`Admin account created for ${email}.`);
}
await disconnectDb();
