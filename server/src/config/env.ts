import "dotenv/config";
import { z } from "zod";

const optional = z.string().trim().default("");
const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().trim().min(1, "is missing"),
  CLIENT_URL: z.url("must be a full address such as http://localhost:3100").transform((url) => url.replace(/\/$/, "")),
  JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
  COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  RAZORPAY_KEY_ID: optional,
  RAZORPAY_KEY_SECRET: optional,
  RAZORPAY_WEBHOOK_SECRET: optional,
  GOOGLE_CLIENT_ID: optional,
  GMAIL_USER: optional,
  GMAIL_APP_PASSWORD: optional.transform((value) => value.replace(/\s/g, "")),
  ENQUIRY_TO: optional,
  REDIS_URL: optional,
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  METRICS_TOKEN: optional,
  RUN_JOBS: z.enum(["true", "false"]).default("true").transform((value) => value === "true"),
  BACKUP_DIR: optional,
  BACKUP_HOURS: z.coerce.number().positive().default(24),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const lines = parsed.error.issues.map((issue) => `  ${issue.path.join(".")} ${issue.message}`);
  console.error(`Check server/.env (see server/.env.example):\n${lines.join("\n")}`);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
