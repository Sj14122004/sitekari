import { model, Schema } from "mongoose";

export const ENQUIRY_STATUSES = ["New", "Contacted", "Closed"] as const;

const enquirySchema = new Schema({
  type: { type: String, enum: ["quote", "contact"], required: true },
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: String,
  businessType: String,
  websiteType: String,
  budget: String,
  message: { type: String, required: true },
  status: { type: String, enum: ENQUIRY_STATUSES, default: "New", required: true },
}, { timestamps: true });
enquirySchema.index({ createdAt: -1 });
export const Enquiry = model("Enquiry", enquirySchema);

export const Subscriber = model("Subscriber", new Schema({
  email: { type: String, required: true, unique: true },
}, { timestamps: true }));
