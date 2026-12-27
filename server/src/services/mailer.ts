import nodemailer, { type Transporter } from "nodemailer";
import { env, isProduction } from "../config/env.js";
import { guard } from "./breaker.js";
import type { OrderDoc } from "../models/Order.js";
import type { ShopOrderDoc } from "../models/ShopOrder.js";

const viaMail = guard("mail", 30);
const BRAND = "Sitekari";
const configured = Boolean(env.GMAIL_USER && env.GMAIL_APP_PASSWORD);
let transport: Transporter | null = configured
  ? nodemailer.createTransport({ service: "gmail", auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 })
  : null;
/** Lets the tests read emails instead of sending them. */
export const useTransport = (next: Transporter | null) => { transport = next; };

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
const rupees = (amount: number) => `Rs ${amount.toLocaleString("en-IN")}`;

interface Letter { to: string; subject: string; intro: string; rows?: [string, string][]; button?: { label: string; url: string }; outro?: string; replyTo?: string }

/** Called by the job queue, which tries again when this fails. */
async function send({ to, subject, intro, rows = [], button, outro, replyTo }: Letter) {
  const text = [intro, ...rows.map(([label, value]) => `${label}: ${value}`), button && `${button.label}: ${button.url}`, outro, BRAND].filter(Boolean).join("\n\n");
  if (!transport) {
    console.info(isProduction ? `Email is not set up, so "${subject}" was not sent.` : `\nEmail is not set up, so this was not sent.\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return;
  }
  const html = `<div style="background:#f0e8e0;padding:32px 16px;font-family:Arial,sans-serif;color:#1c1a1f;font-size:16px;line-height:1.5">
<div style="max-width:560px;margin:auto;background:#fff;border-radius:18px;padding:32px">
<p style="margin:0 0 22px;font-size:24px;font-weight:900;letter-spacing:-.5px">${BRAND}</p>
<p style="margin:0 0 20px">${escape(intro)}</p>
${rows.length ? `<table style="width:100%;border-collapse:collapse;margin-bottom:20px">${rows.map(([label, value]) => `<tr><td style="padding:9px 12px 9px 0;border-top:1px solid #e4dcd3;color:#5d5862;vertical-align:top;white-space:nowrap">${escape(label)}</td><td style="padding:9px 0;border-top:1px solid #e4dcd3">${escape(value).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table>` : ""}
${button ? `<p style="margin:0 0 20px"><a href="${escape(button.url)}" style="display:inline-block;background:#1c1a1f;color:#fff;text-decoration:none;font-weight:bold;padding:13px 24px;border-radius:99px">${escape(button.label)}</a></p>` : ""}
${outro ? `<p style="margin:0;color:#5d5862">${escape(outro)}</p>` : ""}</div></div>`;
  const mail = transport;
  await viaMail(() => mail.sendMail({ from: { name: BRAND, address: env.GMAIL_USER || "no-reply@example.com" }, to, subject, text, html, replyTo }));
}

export const enquiryEmail = (enquiry: { type: string; name: string; email: string; phone?: string | null; businessType?: string | null; websiteType?: string | null; budget?: string | null; message: string }) =>
  send({
    to: env.ENQUIRY_TO || env.GMAIL_USER || "you@example.com",
    replyTo: enquiry.email,
    subject: `${enquiry.type === "quote" ? "Quote request" : "Message"} from ${enquiry.name}`,
    intro: enquiry.type === "quote" ? "Someone asked for a quote on your website." : "Someone sent a message from your contact page.",
    rows: ([["Name", enquiry.name], ["Email", enquiry.email], ["Phone", enquiry.phone], ["Business type", enquiry.businessType], ["Website type", enquiry.websiteType], ["Budget", enquiry.budget], ["Message", enquiry.message]] as [string, string | null | undefined][])
      .filter((row): row is [string, string] => Boolean(row[1])),
    button: { label: "Open enquiries", url: `${env.CLIENT_URL}/admin/enquiries` },
    outro: "Reply to this email to answer them directly.",
  });

export const resetEmail = (to: string, name: string, token: string) =>
  send({
    to, subject: "Reset your password", intro: `Hi ${name}, use the button below to choose a new password. The link works for 30 minutes.`,
    button: { label: "Choose a new password", url: `${env.CLIENT_URL}/reset-password?token=${token}` },
    outro: "If you did not ask for this, ignore this email. Your password stays the same.",
  });

export const orderEmail = (order: OrderDoc) =>
  send({
    to: order.customer!.email, subject: `Order confirmed: ${order.itemName}`,
    intro: `Hi ${order.customer!.name}, your payment has reached us and your order is confirmed. We will contact you for your logo, photos and text.`,
    rows: [["Order", order.itemName], ["Amount paid", rupees(order.amount)], ["Invoice", order.invoiceNumber ?? ""], ["Payment reference", order.razorpayPaymentId ?? ""]],
    button: { label: "View your order", url: `${env.CLIENT_URL}/account/orders/${order.id}` },
  });

export const shopOrderEmail = ({ id, items, total, delivery, orderNumber, razorpayPaymentId }: ShopOrderDoc) =>
  send({
    to: delivery.email, subject: `Order confirmed: ${orderNumber}`,
    intro: `Hi ${delivery.name}, your payment has reached us and your order is confirmed.`,
    rows: [
      ["Items", items.map((item) => `${item.quantity} x ${item.name}, ${rupees((item.price * item.quantity) / 100)}`).join("\n")],
      ["Total paid", rupees(total / 100)],
      ["Deliver to", `${delivery.address}, ${delivery.city}, ${delivery.state} ${delivery.pin}`],
      ["Payment reference", razorpayPaymentId ?? ""],
    ],
    button: { label: "View your order", url: `${env.CLIENT_URL}/orders/${id}` },
  });
