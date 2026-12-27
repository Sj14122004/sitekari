import type { RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import { SharedStore } from "./rate-store.js";
import { HttpError } from "./errors.js";

const limiter = (name: string, minutes: number, limit: number, message: string) =>
  rateLimit({ store: new SharedStore(name), windowMs: minutes * 60_000, limit, standardHeaders: "draft-8", legacyHeaders: false, message: { message } });

const wait = "Too many attempts. Wait a few minutes and try again.";
/** Created per app so that each test starts with fresh counters. */
export const createLimiters = () => ({
  /** Reading public content. The website itself reads on behalf of all visitors, so this is generous. */
  content: limiter("content", 1, 1000, "Too many requests. Please slow down."),
  general: limiter("general", 15, 600, "Too many requests. Please slow down."),
  forms: limiter("forms", 15, 10, "You have sent several messages. Wait a few minutes and try again."),
  login: limiter("login", 15, 20, wait),
  reset: limiter("reset", 60, 6, wait),
});

/** Refuses changes sent from any other website, even if the visitor is logged in here. */
export const sameSiteOnly: RequestHandler = (req, _res, next) => {
  const { origin } = req.headers;
  const reads = req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS";
  if (!reads && origin && origin !== env.CLIENT_URL) throw new HttpError(403, "This request is not allowed from here.");
  next();
};
