import { Router } from "express";
import type { Model } from "mongoose";
import type { ZodType } from "zod";
import { requireAdmin } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { readPage } from "../middleware/page.js";
import { parse } from "../middleware/validate.js";
import { Plan, PortfolioItem, Review, Template } from "../models/content.js";
import { Enquiry } from "../models/Enquiry.js";
import { Order } from "../models/Order.js";
import { forget } from "../services/cache.js";
import { enquiryStatusSchema, planSchema, portfolioSchema, projectStatusSchema, reviewSchema, templateSchema } from "../validation.js";
import { publicOrder } from "./orders.js";

export const adminRoutes = Router();
adminRoutes.use(requireAdmin);

/** List, add, edit and delete for one kind of content. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function manage(path: string, collection: Model<any>, schema: ZodType, sort: Record<string, 1 | -1> = { createdAt: -1, _id: -1 }) {
  const missing = () => new HttpError(404, "This item no longer exists. Refresh the list.");
  adminRoutes.get(`/${path}`, async (_req, res) => { res.json({ items: await collection.find().sort(sort) }); });
  adminRoutes.post(`/${path}`, async (req, res) => {
    const item = await collection.create(parse(schema, req.body) as object);
    await forget(path);
    res.status(201).json({ item });
  });
  adminRoutes.put(`/${path}/:id`, async (req, res) => {
    const item = await collection.findByIdAndUpdate(req.params.id, { $set: parse(schema, req.body) as object }, { returnDocument: "after", runValidators: true });
    if (!item) throw missing();
    await forget(path);
    res.json({ item });
  });
  adminRoutes.delete(`/${path}/:id`, async (req, res) => {
    if (!(await collection.findByIdAndDelete(req.params.id))) throw missing();
    await forget(path);
    res.status(204).end();
  });
}
manage("templates", Template, templateSchema);
manage("plans", Plan, planSchema, { order: 1, price: 1 });
manage("portfolio", PortfolioItem, portfolioSchema);
manage("reviews", Review, reviewSchema);

adminRoutes.get("/enquiries", async (req, res) => { res.json(await readPage(req, Enquiry.find().sort({ createdAt: -1, _id: -1 }), 50)); });
adminRoutes.patch("/enquiries/:id", async (req, res) => {
  const item = await Enquiry.findByIdAndUpdate(req.params.id, { $set: parse(enquiryStatusSchema, req.body) }, { returnDocument: "after" });
  if (!item) throw new HttpError(404, "This enquiry no longer exists. Refresh the list.");
  res.json({ item });
});

adminRoutes.get("/orders", async (req, res) => {
  const { items, ...rest } = await readPage(req, Order.find().sort({ createdAt: -1, _id: -1 }), 50);
  res.json({ items: items.map(publicOrder), ...rest });
});
adminRoutes.patch("/orders/:id", async (req, res) => {
  const { projectStatus } = parse(projectStatusSchema, req.body);
  const order = await Order.findOneAndUpdate({ _id: req.params.id, paymentStatus: "paid" }, { $set: { projectStatus } }, { returnDocument: "after" });
  if (!order) throw new HttpError(409, "Only paid orders have a project status.");
  res.json({ item: publicOrder(order) });
});
