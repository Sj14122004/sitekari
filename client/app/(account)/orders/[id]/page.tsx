import type { Metadata } from "next";
import { OrderPage } from "@/components/checkout/OrderPage";

export const metadata: Metadata = { title: "Your order", description: "What you ordered and where it goes.", robots: { index: false } };

export default async function Page({ params, searchParams }: PageProps<"/orders/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <OrderPage key={id} id={id} isNew={query.new === "1"} />;
}
