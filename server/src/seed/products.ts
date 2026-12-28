import { sampleProducts } from "../catalog.js";
import { Product } from "../models/Product.js";

/** Puts the sample products in a database that has none. Safe when several copies of the API start together. */
export async function addSampleProducts() {
  if (await Product.estimatedDocumentCount()) return;
  await Product.bulkWrite(sampleProducts().map(({ id, ...product }) => ({
    updateOne: { filter: { _id: id }, update: { $setOnInsert: product }, upsert: true },
  })), { ordered: false });
}
