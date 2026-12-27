import { Redis } from "ioredis";
import { env } from "./env.js";
import { log } from "./log.js";

/** Shared by every copy of the API. Without REDIS_URL each copy uses its own memory, which is fine for one copy. */
export let redis: Redis | null = env.REDIS_URL ? new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1, connectTimeout: 3000, commandTimeout: 500 }) : null;
let warned = 0;
redis?.on("error", (error) => {
  if (Date.now() - warned < 30_000) return;
  warned = Date.now();
  log.warn({ err: error }, "Redis is not answering; using memory instead");
});
/** Lets the tests use a stand-in. */
export const useRedis = (next: Redis | null) => { redis = next; };
