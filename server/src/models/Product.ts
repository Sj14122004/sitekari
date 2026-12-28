import { model, Schema } from "mongoose";

/** A copy of the shop's list to look at in the database. The shop itself still takes products and prices from catalog.ts. */
export const Product = model("Product", new Schema({
  _id: { type: String, required: true },
  type: { type: String, required: true },
  name: { type: String, required: true },
  note: { type: String, required: true },
  /** in paise */
  price: { type: Number, required: true, min: 1 },
}, { timestamps: true }));
