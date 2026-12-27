import { Router } from "express";
import type { SortOrder } from "mongoose";
import { HttpError } from "../middleware/errors.js";
import { cached } from "../services/cache.js";
import { Plan, PortfolioItem, Review, Template } from "../models/content.js";

export const contentRoutes = Router();
/** Admin changes clear these at once. */
const SECONDS = 60;
const one = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 80) : "");
const sorts: Record<string, [string, SortOrder][]> = {
  newest: [["createdAt", -1], ["_id", -1]], "price-asc": [["price", 1], ["_id", -1]], "price-desc": [["price", -1], ["_id", -1]],
};

contentRoutes.get("/templates", async (req, res) => {
  const q = one(req.query.q), category = one(req.query.category);
  const filter: Record<string, unknown> = {};
  if (category) filter.category = category;
  if (req.query.featured === "true") filter.featured = true;
  if (q) {
    const pattern = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: pattern }, { category: pattern }, { description: pattern }];
  }
  const sort = one(req.query.sort) in sorts ? one(req.query.sort) : "newest", featured = req.query.featured === "true";
  res.json(await cached("templates", JSON.stringify(["list", q, category, featured, sort]), SECONDS, async () => {
    const [items, categories] = await Promise.all([Template.find(filter).sort(sorts[sort]), Template.distinct("category")]);
    return { items, categories: categories.sort() };
  }));
});
contentRoutes.get("/templates/:slug", async (req, res) => {
  const slug = one(req.params.slug), item = await cached("templates", `one:${slug}`, SECONDS, () => Template.findOne({ slug }));
  if (!item) throw new HttpError(404, "We could not find that template.");
  res.json({ item });
});
contentRoutes.get("/plans", async (_req, res) => { res.json(await cached("plans", "list", SECONDS, async () => ({ items: await Plan.find().sort({ order: 1, price: 1 }) }))); });
contentRoutes.get("/plans/:slug", async (req, res) => {
  const slug = one(req.params.slug), item = await cached("plans", `one:${slug}`, SECONDS, () => Plan.findOne({ slug }));
  if (!item) throw new HttpError(404, "We could not find that plan.");
  res.json({ item });
});
contentRoutes.get("/portfolio", async (_req, res) => { res.json(await cached("portfolio", "list", SECONDS, async () => ({ items: await PortfolioItem.find().sort({ createdAt: -1, _id: -1 }) }))); });
contentRoutes.get("/reviews", async (_req, res) => { res.json(await cached("reviews", "list", SECONDS, async () => ({ items: await Review.find().sort({ createdAt: -1, _id: -1 }) }))); });
