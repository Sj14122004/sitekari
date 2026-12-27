import { model, Schema } from "mongoose";

export const Template = model("Template", new Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  category: { type: String, required: true, index: true },
  price: { type: Number, required: true, min: 1 },
  description: { type: String, required: true },
  image: { type: String, required: true },
  screenshots: { type: [String], default: [] },
  previewUrl: { type: String, default: "" },
  features: { type: [String], default: [] },
  featured: { type: Boolean, default: false },
}, { timestamps: true }));

export const Plan = model("Plan", new Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  price: { type: Number, required: true, min: 1 },
  summary: { type: String, required: true },
  features: { type: [String], default: [] },
  /** Rows of the comparison table, for example { label: "Pages", value: "Up to 3" }. */
  comparison: { type: [new Schema({ label: String, value: String }, { _id: false })], default: [] },
  popular: { type: Boolean, default: false },
  order: { type: Number, default: 0 },
}, { timestamps: true }));

export const PortfolioItem = model("PortfolioItem", new Schema({
  title: { type: String, required: true },
  businessType: { type: String, required: true },
  category: { type: String, required: true },
  description: { type: String, required: true },
  image: { type: String, required: true },
  liveUrl: { type: String, required: true },
  isSample: { type: Boolean, default: false },
}, { timestamps: true }));

export const Review = model("Review", new Schema({
  name: { type: String, required: true },
  business: { type: String, required: true },
  text: { type: String, required: true },
  isPlaceholder: { type: Boolean, default: false },
}, { timestamps: true }));
