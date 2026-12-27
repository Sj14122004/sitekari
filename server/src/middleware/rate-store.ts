import { MemoryStore, type ClientRateLimitInfo, type Options, type Store } from "express-rate-limit";
import { redis } from "../config/redis.js";

/** Counts attempts in Redis, so the limit is shared by every copy of the API. Counts in memory while Redis is off or down. */
export class SharedStore implements Store {
  private readonly own = new MemoryStore();
  private windowMs = 60_000;
  constructor(readonly prefix: string) {}
  init(options: Options) { this.windowMs = options.windowMs; this.own.init(options); }
  async increment(key: string): Promise<ClientRateLimitInfo> {
    if (redis) {
      try {
        const name = this.name(key), totalHits = await redis.incr(name);
        let left = await redis.pttl(name);
        if (left < 0) { await redis.pexpire(name, this.windowMs); left = this.windowMs; }
        return { totalHits, resetTime: new Date(Date.now() + left) };
      } catch { /* counted in memory below */ }
    }
    return this.own.increment(key);
  }
  async decrement(key: string) { await redis?.decr(this.name(key)).catch(() => {}); await this.own.decrement(key); }
  async resetKey(key: string) { await redis?.del(this.name(key)).catch(() => {}); await this.own.resetKey(key); }
  private name(key: string) { return `limit:${this.prefix}:${key}`; }
}
