import { OAuth2Client } from "google-auth-library";
import { env } from "../config/env.js";
import { log } from "../config/log.js";
import { guard } from "./breaker.js";
import { HttpError } from "../middleware/errors.js";

export interface GoogleProfile { id: string; email: string; name: string }
type Verify = (credential: string) => Promise<GoogleProfile>;

const client = new OAuth2Client();
/** Bad logins are not a sign that Google is down, so only connection problems count. */
const viaGoogle = guard("google", 8, (error) => !(error as { code?: string })?.code);
/** Checks Google's signature, the expiry and that the login was made for this website. */
const verifyWithGoogle: Verify = async (credential) => {
  const ticket = await client.verifyIdToken({ idToken: credential, audience: env.GOOGLE_CLIENT_ID });
  const payload = ticket.getPayload();
  if (!payload?.email || !payload.email_verified) throw new Error("Google has not verified this email address.");
  const email = payload.email.toLowerCase();
  return { id: payload.sub, email, name: (payload.name?.trim() || email.split("@")[0]).slice(0, 80) };
};

let verify: Verify | null = env.GOOGLE_CLIENT_ID ? verifyWithGoogle : null;
/** Lets the tests sign in without calling Google. */
export const useVerifier = (next: Verify | null) => { verify = next; };

export async function readGoogleLogin(credential: string): Promise<GoogleProfile> {
  if (!verify) throw new HttpError(503, "Google login is not set up yet. Use your email and password.");
  try {
    const check = verify;
    return await viaGoogle(() => check(credential));
  } catch (error) {
    log.warn({ reason: error instanceof Error ? error.message : "unknown" }, "Google login failed");
    throw new HttpError(401, "Google could not confirm this login. Try again, or use your email and password.");
  }
}
