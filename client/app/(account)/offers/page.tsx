import type { Metadata } from "next";
import { OffersPage } from "@/components/pages/OffersPage";

export const metadata: Metadata = { title: "Offers", description: "Save on a 3 pack or on the box with all five flavours." };

export default function Page() {
  return <OffersPage />;
}
