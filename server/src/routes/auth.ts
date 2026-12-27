import { Router } from "express";
import { env } from "../config/env.js";
import { currentUser, endSession, requireUser, startSession } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import type { createLimiters } from "../middleware/security.js";
import { parse } from "../middleware/validate.js";
import { publicUser, User } from "../models/User.js";
import { readGoogleLogin } from "../services/google.js";
import { hashToken } from "../services/jobs.js";
import { checkPassword, hashPassword } from "../services/passwords.js";
import { enqueue } from "../services/queue.js";
import { forgotSchema, googleSchema, loginSchema, profileSchema, resetSchema, signupSchema } from "../validation.js";

export function authRoutes(limit: ReturnType<typeof createLimiters>) {
  const router = Router();

  router.get("/me", async (req, res) => {
    const user = await currentUser(req);
    res.json({ user: user ? publicUser(user) : null });
  });

  /** What the login page needs to know. A Google client ID is public, not a secret. */
  router.get("/config", (_req, res) => { res.json({ googleClientId: env.GOOGLE_CLIENT_ID || null }); });

  router.post("/signup", limit.login, async (req, res) => {
    const { password, ...details } = parse(signupSchema, req.body);
    if (await User.exists({ email: details.email })) {
      throw new HttpError(409, "You already have an account with this email. Log in instead.", { email: "This email already has an account." });
    }
    const user = await User.create({ ...details, passwordHash: await hashPassword(password) });
    startSession(res, user);
    res.status(201).json({ user: publicUser(user) });
  });

  router.post("/login", limit.login, async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const user = await User.findOne({ email }).select("+passwordHash");
    const { valid, outdated } = await checkPassword(password, user?.passwordHash);
    if (!user || !valid) throw new HttpError(401, "The email or password is not right. Check both and try again.");
    // older accounts move to Argon2id at their next login, unless the password changed in the meantime
    if (outdated) await User.updateOne({ _id: user._id, passwordHash: user.passwordHash }, { $set: { passwordHash: await hashPassword(password) } });
    startSession(res, user);
    res.json({ user: publicUser(user) });
  });

  router.post("/google", limit.login, async (req, res) => {
    const google = await readGoogleLogin(parse(googleSchema, req.body).credential);
    let user = await User.findOne({ googleId: google.id });
    let passwordRemoved = false;
    if (!user) {
      user = await User.findOne({ email: google.email }).select("+passwordHash +googleId");
      if (user?.googleId) throw new HttpError(409, "This email is connected to a different Google account.");
      if (user) {
        // Anyone could have signed up with this address before. Google has now proved who owns it,
        // so a password set without that proof stops working and its sessions end.
        if (user.passwordHash && !user.emailVerified) {
          user.passwordHash = undefined;
          user.sessionVersion += 1;
          passwordRemoved = true;
        }
        user.set({ googleId: google.id, emailVerified: true });
        await user.save();
      } else {
        user = await User.create({ name: google.name, email: google.email, googleId: google.id, emailVerified: true });
      }
    }
    startSession(res, user);
    res.json({ user: publicUser(user), passwordRemoved });
  });

  router.post("/logout", (_req, res) => { endSession(res); res.status(204).end(); });

  router.post("/forgot-password", limit.reset, async (req, res) => {
    const { email } = parse(forgotSchema, req.body);
    await enqueue("reset-email", { email }); // the same work for every address, so the time gives nothing away
    res.json({ message: "If that email has an account, a reset link is on its way. It works for 30 minutes." });
  });

  router.post("/reset-password", limit.login, async (req, res) => {
    const { token, password } = parse(resetSchema, req.body);
    const passwordHash = await hashPassword(password);
    // One step, so the same link can never be used twice.
    const user = await User.findOneAndUpdate(
      { resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } },
      { $set: { passwordHash, emailVerified: true }, $inc: { sessionVersion: 1 }, $unset: { resetTokenHash: 1, resetTokenExpires: 1 } },
    );
    if (!user) throw new HttpError(400, "This link has expired or was already used. Ask for a new one.");
    endSession(res);
    res.json({ message: "Your password is changed. Log in with the new one." });
  });

  router.patch("/profile", requireUser, async (req, res) => {
    req.user!.set(parse(profileSchema, req.body));
    await req.user!.save();
    res.json({ user: publicUser(req.user!) });
  });

  return router;
}
