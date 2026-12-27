import { createHash, randomBytes } from "node:crypto";
import { Enquiry } from "../models/Enquiry.js";
import { Order } from "../models/Order.js";
import { ShopOrder } from "../models/ShopOrder.js";
import { User } from "../models/User.js";
import { enquiryEmail, orderEmail, resetEmail, shopOrderEmail } from "./mailer.js";

export interface JobData {
  "order-email": { id: string }; "shop-order-email": { id: string }; "enquiry-email": { id: string };
  /** any address someone typed, whether or not it has an account */
  "reset-email": { email: string };
}
const RESET_MINUTES = 30;
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const handlers: { [K in keyof JobData]: (data: JobData[K]) => Promise<void> } = {
  "order-email": async ({ id }) => { const order = await Order.findById(id); if (order) await orderEmail(order); },
  "shop-order-email": async ({ id }) => { const order = await ShopOrder.findById(id); if (order) await shopOrderEmail(order); },
  "enquiry-email": async ({ id }) => { const enquiry = await Enquiry.findById(id); if (enquiry) await enquiryEmail(enquiry); },
  // The secret link is made here, so it never sits in the queue.
  "reset-email": async ({ email }) => {
    const token = randomBytes(32).toString("hex");
    const user = await User.findOneAndUpdate({ email }, { $set: { resetTokenHash: hashToken(token), resetTokenExpires: new Date(Date.now() + RESET_MINUTES * 60_000) } });
    if (user) await resetEmail(user.email, user.name, token);
  },
};
