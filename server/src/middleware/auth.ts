import type { CookieOptions, Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import { env, isProduction } from "../config/env.js";
import { User, type UserDoc } from "../models/User.js";
import { HttpError } from "./errors.js";

declare module "express-serve-static-core" { interface Request { user?: UserDoc } }

const COOKIE = "sitekari_session";
const WEEK = 7 * 24 * 60 * 60;
const cookieOptions: CookieOptions = {
  httpOnly: true, sameSite: env.COOKIE_SAMESITE, secure: isProduction || env.COOKIE_SAMESITE === "none", path: "/",
};

export function startSession(res: Response, user: UserDoc) {
  const token = jwt.sign({ v: user.sessionVersion }, env.JWT_SECRET, { subject: user.id, expiresIn: WEEK, algorithm: "HS256" });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: WEEK * 1000 });
}
export const endSession = (res: Response) => { res.clearCookie(COOKIE, cookieOptions); };

/** The user is read from the database each time, so a role change or password reset applies at once. */
export async function currentUser(req: Request): Promise<UserDoc | null> {
  const token = req.cookies?.[COOKIE];
  if (typeof token !== "string") return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof payload === "string" || !payload.sub) return null;
    const user = await User.findById(payload.sub);
    return user && user.sessionVersion === payload.v ? user : null;
  } catch {
    return null;
  }
}

export const requireUser: RequestHandler = async (req, _res, next) => {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, "Log in to continue.");
  req.user = user;
  next();
};

export const requireAdmin: RequestHandler = async (req, _res, next) => {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, "Log in to continue.");
  if (user.role !== "admin") throw new HttpError(403, "Only an admin can do this.");
  req.user = user;
  next();
};
