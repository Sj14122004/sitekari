import { redis } from "../config/redis.js";

const memory = new Map<string, { until: number; text: string }>();
const versions = new Map<string, number>();
const LIMIT = 500;

/**
 * Remembers the answer of `load` for a while. Entries belong to a group, and `forget(group)` drops them all at once by
 * moving the group to a new version. An answer that was loading during a change lands in the old version and is never used.
 * For public data only. If Redis fails, the answer simply comes from the database.
 */
export async function cached<T>(group: string, key: string, seconds: number, load: () => Promise<T>): Promise<T> {
  const store = redis;
  if (!store) {
    const name = `${group}:${versions.get(group) ?? 0}:${key}`, found = memory.get(name);
    if (found && found.until > Date.now()) return JSON.parse(found.text) as T;
    const text = JSON.stringify(await load());
    if (memory.size >= LIMIT) memory.delete(memory.keys().next().value!);
    memory.set(name, { until: Date.now() + seconds * 1000, text });
    return JSON.parse(text) as T;
  }
  let name = "";
  try {
    name = `cache:${group}:${(await store.get(`cache-version:${group}`)) ?? 0}:${key}`;
    const found = await store.get(name);
    if (found) return JSON.parse(found) as T;
  } catch { name = ""; }
  const text = JSON.stringify(await load());
  if (name) await store.set(name, text, "EX", seconds).catch(() => {});
  return JSON.parse(text) as T;
}
export async function forget(group: string) {
  versions.set(group, (versions.get(group) ?? 0) + 1);
  await redis?.incr(`cache-version:${group}`).catch(() => {}); // the short lifetime covers a missed change
}
