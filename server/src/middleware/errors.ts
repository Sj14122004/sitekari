import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";
import { log } from "../config/log.js";

export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly fields?: Record<string, string>) { super(message); }
}

export const notFound: RequestHandler = (_req, res) => { res.status(404).json({ message: "There is nothing at this address." }); };

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (error instanceof HttpError) return void res.status(error.status).json({ message: error.message, fields: error.fields });
  if (error instanceof mongoose.Error.CastError) return void res.status(404).json({ message: "We could not find that." });
  if (error?.code === 11000) {
    const field = Object.keys(error.keyPattern ?? {})[0] ?? "name";
    return void res.status(409).json({ message: "That already exists.", fields: { [field]: "This is already in use. Choose another." } });
  }
  if (error?.type === "entity.parse.failed") return void res.status(400).json({ message: "The request could not be read." });
  if (error?.type === "entity.too.large") return void res.status(413).json({ message: "That is too much text to send at once." });
  log.error({ err: error, requestId: req.id }, "Request failed");
  res.status(500).json({ message: "Something went wrong on our side. Please try again." });
};
