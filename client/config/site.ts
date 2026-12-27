/** The brand name, contact details and page details. Change them here and the whole site follows. */
export const site = {
  name: "Sitekari",
  title: "Sitekari: Plant Protein Bars",
  description: "Five bold flavours of plant protein bar. Pressed, not baked.",

  // Placeholders: replace these before you go live.
  email: "hello@example.com",
  phone: "+91 00000 00000",
  location: "Noida, Uttar Pradesh, India",
  hours: "Monday to Saturday, 10 AM to 7 PM",
  social: [
    { label: "Instagram", href: "#" },
    { label: "Facebook", href: "#" },
    { label: "LinkedIn", href: "#" },
  ],

  /** Public address of the website. Set it in client/.env.local. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3100",
} as const;

export const mailHref = `mailto:${site.email}`;
export const telHref = `tel:${site.phone.replace(/[^+\d]/g, "")}`;
