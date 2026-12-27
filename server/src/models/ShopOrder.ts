import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

const text = { type: String, required: true } as const;
const shopOrderSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  /** Names and prices are copied here, so later price changes never change an old order. Prices are in paise. */
  items: { type: [new Schema({ productId: text, name: text, price: { type: Number, required: true }, quantity: { type: Number, required: true } }, { _id: false })], required: true },
  total: { type: Number, required: true },
  currency: { type: String, default: "INR", required: true },
  /** The same basket in one line, to recognise an unpaid order that is tried again. */
  basket: text,
  delivery: { type: new Schema({ name: text, phone: text, email: text, address: text, city: text, state: text, pin: text }, { _id: false }), required: true },
  paymentStatus: { type: String, enum: ["pending", "paid"], default: "pending", required: true },
  razorpayOrderId: { type: String, required: true, unique: true },
  razorpayPaymentId: String,
  orderNumber: { type: String, unique: true, sparse: true },
  paidAt: Date,
}, { timestamps: true });

shopOrderSchema.index({ user: 1, paymentStatus: 1, paidAt: -1, _id: -1 });
shopOrderSchema.index({ user: 1, basket: 1, createdAt: -1 });

export type ShopOrderDoc = HydratedDocument<InferSchemaType<typeof shopOrderSchema>>;
export const ShopOrder = model("ShopOrder", shopOrderSchema);
