import type { Metadata } from "next";
import { ContactPage } from "@/components/pages/ContactPage";

export const metadata: Metadata = { title: "Contact", description: "Send us a message, or reach us by email or phone." };

export default function Page() {
  return <ContactPage />;
}
