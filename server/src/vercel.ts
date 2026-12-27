/** Runs the API on Vercel, where nothing keeps running between requests. Other servers use index.ts. */
import type { IncomingMessage, ServerResponse } from "node:http";
import { waitUntil } from "@vercel/functions";
import { createApp } from "./app.js";
import { connectDb } from "./config/db.js";
import { log } from "./config/log.js";
import { drainJobs } from "./services/queue.js";

const app = createApp();
let database: Promise<void> | undefined, drained = 0;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    await (database ??= connectDb());
  } catch (error) {
    database = undefined; // the next visitor tries again
    log.error({ err: error }, "Could not connect to MongoDB");
    res.writeHead(503, { "Content-Type": "application/json" }).end(JSON.stringify({ message: "The shop is not reachable right now. Try again in a minute." }));
    return;
  }
  // Emails go out after the answer. Failed ones are tried again when later visitors come.
  if (req.method !== "GET" || Date.now() - drained > 60_000) {
    drained = Date.now();
    waitUntil(new Promise((done) => { res.once("close", done); }).then(drainJobs).catch((error) => log.error({ err: error }, "The job queue could not be read")));
  }
  app(req, res);
}
