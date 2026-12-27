import { randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import bcrypt from "bcrypt";

/** Argon2id (the library's default kind) with the settings OWASP recommends: 19 MB of memory, 2 rounds. */
const SETTINGS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };
export const hashPassword = (password: string) => hash(password, SETTINGS);
/** Checked when there is no password to check, so both answers take the same time. */
const decoy = hashPassword(randomBytes(16).toString("hex"));

/** Older accounts still have a bcrypt hash. `outdated` asks the caller to save a new one. */
export async function checkPassword(password: string, stored: string | null | undefined) {
  if (stored?.startsWith("$2")) { const valid = await bcrypt.compare(password, stored); return { valid, outdated: valid }; }
  const valid = await verify(stored ?? (await decoy), password);
  return { valid: Boolean(stored) && valid, outdated: false };
}
