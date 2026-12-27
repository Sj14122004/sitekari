import type { Metadata } from "next";
import { CartPage } from "@/components/cart/CartPage";

export const metadata: Metadata = { title: "Your cart", description: "The bars you picked." };

export default function Page() {
  return <CartPage />;
}
