import { pino } from "pino";
import { env, isProduction } from "./env.js";

/** One JSON line per event, so logs can be searched. Never log passwords, cookies, tokens or message texts. */
export const log = pino({
  level: env.NODE_ENV === "test" ? "silent" : env.LOG_LEVEL,
  base: { service: "sitekari-api", host: process.env.HOSTNAME },
  redact: ["req.headers.cookie", "req.headers.authorization", "res.headers['set-cookie']", "*.password", "*.token"],
  ...(isProduction || env.NODE_ENV === "test" ? {} : { transport: { target: "pino-pretty", options: { ignore: "pid,service,host", translateTime: "HH:MM:ss", singleLine: true } } }),
});
