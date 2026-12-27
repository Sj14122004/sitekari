import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
import { env } from "./config/env.js";
import { measure, metrics, requestLog } from "./middleware/observe.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { createLimiters, sameSiteOnly } from "./middleware/security.js";
import { adminRoutes } from "./routes/admin.js";
import { authRoutes } from "./routes/auth.js";
import { contentRoutes } from "./routes/content.js";
import { enquiryRoutes } from "./routes/enquiries.js";
import { orderRoutes } from "./routes/orders.js";
import { razorpayWebhook } from "./routes/razorpay-webhook.js";
import { shopOrderRoutes } from "./routes/shop-orders.js";

let closing = false;
/** Tells the load balancer to send visitors elsewhere. */
export const setClosing = () => { closing = true; };

export function createApp() {
  const app = express(), limit = createLimiters();
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(requestLog, measure);
  app.use(helmet());
  app.use(compression()); // Brotli when the browser supports it, otherwise gzip
  app.use(cors({ origin: env.CLIENT_URL, credentials: true, methods: ["GET", "POST", "PUT", "PATCH", "DELETE"] }));
  app.use(sameSiteOnly);
  app.use("/api/razorpay-webhook", limit.content, razorpayWebhook); // before express.json: the signature covers the raw bytes
  app.use(express.json({ limit: "50kb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => { res.json({ ok: true }); });
  /** Alive is not enough: this one also needs the database. */
  app.get("/api/ready", async (_req, res) => {
    const ok = !closing && mongoose.connection.readyState === 1 && (await mongoose.connection.db!.admin().ping().then(() => true, () => false));
    res.status(ok ? 200 : 503).json({ ok });
  });
  app.get("/metrics", metrics);
  app.use("/api/auth", limit.general, authRoutes(limit));
  app.use("/api/orders", limit.general, orderRoutes);
  app.use("/api/shop-orders", limit.general, shopOrderRoutes);
  app.use("/api/admin", limit.general, adminRoutes);
  app.use(["/api/enquiries", "/api/newsletter"], limit.forms);
  app.use("/api", limit.content, enquiryRoutes, contentRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
