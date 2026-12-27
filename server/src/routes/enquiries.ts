import { Router } from "express";
import { parse } from "../middleware/validate.js";
import { Enquiry, Subscriber } from "../models/Enquiry.js";
import { enqueue } from "../services/queue.js";
import { contactSchema, newsletterSchema, quoteSchema } from "../validation.js";

export const enquiryRoutes = Router();

enquiryRoutes.post("/enquiries/quote", async (req, res) => {
  const enquiry = await Enquiry.create({ type: "quote", ...parse(quoteSchema, req.body) });
  await enqueue("enquiry-email", { id: enquiry.id });
  res.status(201).json({ message: "Your request has reached us. We will reply with a plan and a price during working hours." });
});
enquiryRoutes.post("/enquiries/contact", async (req, res) => {
  const enquiry = await Enquiry.create({ type: "contact", ...parse(contactSchema, req.body) });
  await enqueue("enquiry-email", { id: enquiry.id });
  res.status(201).json({ message: "Your message has reached us. We will reply during working hours." });
});
enquiryRoutes.post("/newsletter", async (req, res) => {
  const { email } = parse(newsletterSchema, req.body);
  // Signing up twice is fine, and the answer does not reveal who is already on the list.
  await Subscriber.updateOne({ email }, { $setOnInsert: { email } }, { upsert: true });
  res.status(201).json({ message: "You are on the list." });
});
