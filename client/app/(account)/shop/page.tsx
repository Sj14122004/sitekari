import type { Metadata } from "next";
import { ShopPage } from "@/components/shop/ShopPage";
import { TYPES } from "@/lib/products";

export const metadata: Metadata = { title: "Shop", description: "Bars, packs, protein powder, bites, nut butter and shakers." };

export default async function Page({ searchParams }: PageProps<"/shop">) {
  const { type } = await searchParams;
  return <ShopPage type={TYPES.find(({ id }) => id === type)?.id ?? null} />;
}
