import type { Metadata } from "next";
import { CheckoutPage } from "@/components/checkout/CheckoutPage";

export const metadata: Metadata = { title: "Checkout", description: "Pay for your order.", robots: { index: false } };

export default function Page() {
  return <CheckoutPage />;
}
