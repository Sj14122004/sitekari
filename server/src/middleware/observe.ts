import { randomUUID, timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { pinoHttp } from "pino-http";
import { collectDefaultMetrics, Histogram, Registry, Summary } from "prom-client";
import { env } from "../config/env.js";
import { log } from "../config/log.js";

const QUIET = new Set(["/api/health", "/api/ready", "/metrics"]);
const plain = (url = "") => url.split("?")[0];

/** Every request gets an id, which is also sent back, so a visitor's problem can be found in the logs. */
export const requestLog = pinoHttp({
  logger: log,
  genReqId: (req, res) => { const sent = req.headers["x-request-id"], id = typeof sent === "string" && /^[\w-]{8,64}$/.test(sent) ? sent : randomUUID(); res.setHeader("X-Request-Id", id); return id; },
  serializers: { req: (req) => ({ id: req.id, method: req.method, url: plain(req.url) }), res: (res) => ({ status: res.statusCode }) },
  customLogLevel: (_req, res, error) => (error || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info"),
  autoLogging: { ignore: (req) => QUIET.has(plain(req.url)) },
});

const registry = new Registry();
if (env.NODE_ENV !== "test") collectDefaultMetrics({ register: registry });
const durations = new Histogram({ name: "http_request_duration_seconds", help: "Time to answer", labelNames: ["method", "route", "status"], buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10], registers: [registry] });
const recent = new Summary({ name: "http_request_recent_seconds", help: "Time to answer in the last 5 minutes", percentiles: [0.5, 0.95, 0.99], maxAgeSeconds: 300, ageBuckets: 5, registers: [registry] });

export const measure: RequestHandler = (req, res, next) => {
  if (QUIET.has(req.path)) return next();
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const seconds = Number(process.hrtime.bigint() - start) / 1e9;
    durations.observe({ method: req.method, route: req.route ? `${req.baseUrl}${String(req.route.path)}` : "none", status: res.statusCode }, seconds);
    recent.observe(seconds);
  });
  next();
};
/** For Prometheus. Closed unless METRICS_TOKEN is set. */
export const metrics: RequestHandler = async (req, res, next) => {
  const given = Buffer.from(req.get("authorization") ?? ""), wanted = Buffer.from(`Bearer ${env.METRICS_TOKEN}`);
  if (!env.METRICS_TOKEN || given.length !== wanted.length || !timingSafeEqual(given, wanted)) return next();
  res.type(registry.contentType).send(await registry.metrics());
};
/** Writes the slowest visitors' times to the log once a minute: 95 of 100 requests were faster than p95. */
export function reportSpeed() {
  let before = 0;
  return setInterval(() => void recent.get().then(({ values }) => {
    const count = values.find(({ metricName }) => metricName?.endsWith("_count"))?.value ?? 0;
    const ms = (quantile: number) => Math.round((values.find(({ labels }) => labels.quantile === quantile)?.value ?? 0) * 1000);
    if (count !== before) log.info({ requests: count - before, p50ms: ms(0.5), p95ms: ms(0.95), p99ms: ms(0.99) }, "Speed");
    before = count;
  }), 60_000).unref();
}
