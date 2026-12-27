import type { Metadata } from "next";
import { AboutPage } from "@/components/pages/AboutPage";

export const metadata: Metadata = { title: "About", description: "How our bars are made and what is inside them." };

export default function Page() {
  return <AboutPage />;
}
