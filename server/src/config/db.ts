import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", true);
mongoose.set("maxTimeMS", 8000); // a slow query gives up instead of blocking others
/** Send "id" instead of "_id" and never send "__v". */
mongoose.set("toJSON", {
  virtuals: true,
  versionKey: false,
  transform: (_doc, out: Record<string, unknown>) => { delete out._id; return out; },
});

export async function connectDb(uri = env.MONGODB_URI) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, socketTimeoutMS: 45_000, maxPoolSize: process.env.VERCEL ? 5 : 50 });
}
export const disconnectDb = () => mongoose.disconnect();
