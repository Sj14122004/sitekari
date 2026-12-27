import { createHash } from "node:crypto";
import type { RequestHandler } from "express";
import { model, Schema } from "mongoose";
import { HttpError } from "./errors.js";

const Reply = model("IdempotentReply", new Schema({
  _id: { type: String, required: true },
  request: { type: String, required: true },
  status: Number,
  body: Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now, expires: 24 * 60 * 60 },
}, { versionKey: false }));
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const STUCK = 60_000;

/** A request sent twice with the same Idempotency-Key runs once; the second one gets the first one's answer. Use after requireUser. */
export const idempotent: RequestHandler = async (req, res, next) => {
  const key = req.get("idempotency-key");
  if (!key) return next();
  if (!/^[\w-]{16,64}$/.test(key)) throw new HttpError(400, "The request key is not valid.");
  const _id = sha(`${req.user!.id}:${req.baseUrl}${req.path}:${key}`), request = sha(JSON.stringify(req.body ?? null));
  await Reply.deleteOne({ _id, status: { $exists: false }, createdAt: { $lt: new Date(Date.now() - STUCK) } }); // left by a crash
  try { await Reply.create({ _id, request }); } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    const before = await Reply.findById(_id);
    if (before && before.request !== request) throw new HttpError(422, "This request key was already used for something else.");
    if (!before?.status) throw new HttpError(409, "Your order is still being prepared. Try again in a few seconds.");
    return void res.status(before.status).json(before.body);
  }
  const send = res.json.bind(res);
  res.json = (body) => {
    // a refused request may be corrected and sent again
    const saved = res.statusCode < 400 ? Reply.updateOne({ _id }, { $set: { status: res.statusCode, body: JSON.parse(JSON.stringify(body)) } }) : Reply.deleteOne({ _id });
    void saved.catch(() => {}).then(() => send(body));
    return res;
  };
  next();
};
