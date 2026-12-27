import type { Model } from "mongoose";
import { connectDb, disconnectDb } from "../config/db.js";
import { Plan, PortfolioItem, Review, Template } from "../models/content.js";
import { plans, portfolio, reviews, templates } from "./data.js";

/** Fills only the collections that are empty, so it never overwrites your own changes. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fill(label: string, collection: Model<any>, items: object[]) {
  if (await collection.estimatedDocumentCount()) return console.info(`${label}: already has content, left as it is`);
  await collection.create(items);
  console.info(`${label}: added ${items.length}`);
}

await connectDb();
await fill("Templates", Template, templates);
await fill("Plans", Plan, plans);
await fill("Portfolio", PortfolioItem, portfolio);
await fill("Reviews", Review, reviews);
await disconnectDb();
