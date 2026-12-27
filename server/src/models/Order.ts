import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

export const PROJECT_STATUSES = ["Order received", "In design", "In development", "In review", "Launched"] as const;

const orderSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  itemType: { type: String, enum: ["plan", "template"], required: true },
  itemSlug: { type: String, required: true },
  /** Name and price are copied here so later edits in admin never change an old order. */
  itemName: { type: String, required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: "INR", required: true },
  customer: { name: { type: String, required: true }, email: { type: String, required: true }, phone: { type: String, required: true } },
  paymentStatus: { type: String, enum: ["pending", "paid"], default: "pending", required: true },
  projectStatus: { type: String, enum: PROJECT_STATUSES, default: "Order received", required: true },
  razorpayOrderId: { type: String, required: true, unique: true },
  razorpayPaymentId: String,
  invoiceNumber: { type: String, unique: true, sparse: true },
  paidAt: Date,
}, { timestamps: true });

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

export type OrderDoc = HydratedDocument<InferSchemaType<typeof orderSchema>>;
export const Order = model("Order", orderSchema);

const Counter = model("Counter", new Schema({ _id: { type: String, required: true }, value: { type: Number, default: 0 } }));

/** SK-2026-0001, SK-2026-0002 and so on, restarting each year. */
export async function nextInvoiceNumber(date = new Date()) {
  const year = date.getFullYear();
  const counter = await Counter.findByIdAndUpdate(`invoice-${year}`, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" });
  return `SK-${year}-${String(counter!.value).padStart(4, "0")}`;
}
