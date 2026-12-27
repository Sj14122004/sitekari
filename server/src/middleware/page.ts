import type { Request } from "express";
import type { Query } from "mongoose";

const whole = (value: unknown, fallback: number, max: number) => {
  const n = typeof value === "string" ? Number(value) : NaN;
  return Number.isInteger(n) && n >= 1 ? Math.min(n, max) : fallback;
};
/** Reads ?page and ?limit, and returns that part of a sorted list and how many pages there are. */
export async function readPage<T>(req: Request, list: Query<T[], T>, size = 20) {
  const page = whole(req.query.page, 1, 100_000), limit = whole(req.query.limit, size, 100);
  const [items, total] = await Promise.all([list.clone().skip((page - 1) * limit).limit(limit), list.model.countDocuments(list.getFilter())]);
  return { items, page, pages: Math.max(1, Math.ceil(total / limit)), total };
}
