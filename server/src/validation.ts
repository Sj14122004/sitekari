import { z } from "zod";
import { ENQUIRY_STATUSES } from "./models/Enquiry.js";
import { PROJECT_STATUSES } from "./models/Order.js";

const text = (min: number, max: number, message: string) => z.string(message).trim().min(min, message).max(max, `Keep this under ${max} characters.`);
const name = text(1, 80, "Enter your name.");
const email = z.string("Enter your email address.").trim().toLowerCase().max(160, "This email is too long.").pipe(z.email("Enter an email address like name@example.com."));
const phone = z.string("Enter your phone number.").trim().max(20, "This number is too long.")
  .refine((value) => /^[+\d][\d\s()-]*$/.test(value) && value.replace(/\D/g, "").length >= 10, "Enter a phone number with at least 10 digits.");
const optionalPhone = z.union([z.literal(""), phone]).default("");
/** bcrypt reads only the first 72 bytes, so longer passwords are refused instead of being cut. */
const password = z.string("Enter a password.").min(8, "Use at least 8 characters.").refine((value) => Buffer.byteLength(value) <= 72, "Use a shorter password.");

export const quoteSchema = z.object({
  name, email, phone,
  businessType: text(1, 80, "Tell us what kind of business you run."),
  websiteType: text(1, 80, "Choose a website type."),
  budget: text(1, 80, "Choose a budget range."),
  message: text(10, 2000, "Write at least a sentence about what you need."),
});
export const contactSchema = z.object({ name, email, message: text(10, 2000, "Write at least a sentence so we can help.") });
export const newsletterSchema = z.object({ email });

export const signupSchema = z.object({ name, email, phone: optionalPhone, password });
export const googleSchema = z.object({ credential: z.string("Google did not send a login.").min(1, "Google did not send a login.").max(4096, "This login is not valid.") });
export const loginSchema = z.object({ email, password: z.string("Enter your password.").min(1, "Enter your password.").max(200, "Check your password.") });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: z.string("This link is not valid.").length(64, "This link is not valid."), password });
export const profileSchema = z.object({ name, phone: optionalPhone });

export const orderSchema = z.object({
  itemType: z.enum(["plan", "template"], "Choose a plan or a template."),
  slug: text(1, 120, "Choose a plan or a template."),
  name, phone,
});
const cartLine = z.object({ id: z.string().max(40), quantity: z.number().int().min(1).max(20) });
export const shopOrderSchema = z.object({
  items: z.array(cartLine, "Your cart is empty.").min(1, "Your cart is empty.").max(60, "Your cart has too many different items.")
    .refine((items) => new Set(items.map((item) => item.id)).size === items.length, "Your cart lists an item twice. Refresh the page."),
  /** in paise, as the visitor saw it */
  total: z.number("The total is missing.").int(),
  name, phone,
  address: text(5, 200, "Enter your house number and street."),
  city: text(2, 80, "Enter your city."),
  state: text(2, 80, "Enter your state."),
  pin: z.string("Enter your PIN code.").trim().regex(/^[1-9]\d{5}$/, "Enter a 6 digit PIN code."),
});
export const verifySchema = z.object({
  razorpay_order_id: text(1, 100, "Payment details are missing."),
  razorpay_payment_id: text(1, 100, "Payment details are missing."),
  razorpay_signature: text(1, 200, "Payment details are missing."),
});

/* ---------- admin ---------- */
/** A path on this site or a full web address. Anything else, such as "javascript:", is refused. */
const isLink = (value: string) => /^\/(?!\/)/.test(value) || /^https?:\/\/[^\s]+$/.test(value);
const link = text(1, 500, "Enter an address.").refine(isLink, "Start with / for this site, or https:// for another one.");
const optionalLink = z.string().trim().max(500).default("").refine((value) => !value || isLink(value), "Start with / for this site, or https:// for another one.");
const price = z.coerce.number("Enter a price in rupees.").int("Use whole rupees.").min(1, "Enter a price above zero.").max(10_000_000, "This price is too high.");
const slug = z.string().trim().toLowerCase().max(120).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use small letters, numbers and dashes.");
const lines = z.array(z.string().trim().min(1).max(200, "Keep each line under 200 characters.")).max(40, "Use 40 lines or fewer.").default([]);

export const templateSchema = z.object({
  name: text(1, 80, "Enter a name."), slug, category: text(1, 60, "Enter a category."), price,
  description: text(1, 1000, "Enter a description."), image: link,
  screenshots: z.array(link).max(12, "Use 12 screenshots or fewer.").default([]),
  previewUrl: optionalLink, features: lines, featured: z.boolean().default(false),
});
export const planSchema = z.object({
  name: text(1, 80, "Enter a name."), slug, price, summary: text(1, 300, "Enter a short summary."), features: lines,
  comparison: z.array(z.object({ label: text(1, 80, "Each row needs a label."), value: text(1, 80, "Each row needs a value.") })).max(40).default([]),
  popular: z.boolean().default(false), order: z.coerce.number("Enter a number.").int().min(0).max(999).default(0),
});
export const portfolioSchema = z.object({
  title: text(1, 100, "Enter a title."), businessType: text(1, 80, "Enter a business type."), category: text(1, 60, "Enter a category."),
  description: text(1, 1000, "Enter a description."), image: link, liveUrl: link, isSample: z.boolean().default(false),
});
export const reviewSchema = z.object({
  name: text(1, 80, "Enter a name."), business: text(1, 120, "Enter the business."), text: text(1, 1000, "Enter the review."), isPlaceholder: z.boolean().default(false),
});
export const enquiryStatusSchema = z.object({ status: z.enum(ENQUIRY_STATUSES, "Choose a status from the list.") });
export const projectStatusSchema = z.object({ projectStatus: z.enum(PROJECT_STATUSES, "Choose a status from the list.") });
