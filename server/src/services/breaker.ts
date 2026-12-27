import CircuitBreaker from "opossum";
import { log } from "../config/log.js";

/**
 * Guards calls to another company's service: each call has a time limit, and after repeated failures calls stop for
 * 20 seconds, so that one broken service cannot hold up the rest of the shop.
 */
export function guard(name: string, seconds: number, isOurMistake: (error: unknown) => boolean = () => false) {
  const breaker = new CircuitBreaker((run: () => Promise<unknown>) => run(), {
    timeout: seconds * 1000, errorThresholdPercentage: 50, volumeThreshold: 5, resetTimeout: 20_000, errorFilter: isOurMistake,
  });
  breaker.on("open", () => log.error({ dependency: name }, "Too many failures; pausing calls"));
  breaker.on("close", () => log.info({ dependency: name }, "Working again"));
  return <T>(run: () => Promise<T>) => breaker.fire(run) as Promise<T>;
}
