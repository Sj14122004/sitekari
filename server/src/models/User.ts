import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, default: "" },
  /** Empty for people who only use Google. */
  passwordHash: { type: String, select: false },
  googleId: { type: String, unique: true, sparse: true, select: false },
  /** True once Google or a reset link has proved that this person owns the email address. */
  emailVerified: { type: Boolean, default: false, required: true },
  role: { type: String, enum: ["customer", "admin"], default: "customer", required: true },
  /** Raised when the password changes, which logs out every older session. */
  sessionVersion: { type: Number, default: 0, required: true },
  resetTokenHash: { type: String, select: false },
  resetTokenExpires: { type: Date, select: false },
}, { timestamps: true });

userSchema.index({ resetTokenHash: 1 }, { sparse: true });

export type UserDoc = HydratedDocument<InferSchemaType<typeof userSchema>>;
export const User = model("User", userSchema);

export const publicUser = (user: UserDoc) => ({ id: user.id as string, name: user.name, email: user.email, phone: user.phone, joined: user.createdAt, role: user.role });
