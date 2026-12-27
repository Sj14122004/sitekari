import { FLAVOURS } from "@/lib/bars/data";

export type ProductType = "bars" | "packs" | "protein" | "bites" | "butter" | "shakers";
export const TYPES: readonly { id: ProductType; label: string }[] = [
  { id: "bars", label: "Bars" },
  { id: "packs", label: "Packs" },
  { id: "protein", label: "Protein powder" },
  { id: "bites", label: "Bites" },
  { id: "butter", label: "Nut butter" },
  { id: "shakers", label: "Shakers" },
];

export interface Product {
  id: string;
  type: ProductType;
  name: string;
  note: string;
  /** in paise */
  price: number;
  /** decides the colour and the pictured ingredients */
  flavour: number;
  /** only 3 packs: the three flavours inside */
  flavours?: number[];
}

/** Prices in paise, in whole rupees: 9900 is ₹99. Every price is a sample until you set your own. Change server/src/catalog.ts too. */
export const BAR_PRICE = 9900;
export const PACK_PRICE = 24900;
export const PACK_SAVING = BAR_PRICE * 3 - PACK_PRICE;
export const money = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

const make = (type: ProductType, name: string, note: string, price: number) => (flavour: number): Product => ({
  id: `${type}-${flavour}`, type, name: `${FLAVOURS[flavour].name} ${name}`.trim(), note, price, flavour,
});

/** Everything in the shop. Only the bars come from the original page: all prices and the other products are samples to replace with real ones. */
export const PRODUCTS: readonly Product[] = [
  ...[0, 1, 2, 3, 4].map(make("bars", "", "Plant protein bar, 50 g", BAR_PRICE)),
  { id: "packs-all", type: "packs", name: "All Five Box", note: "One bar of every flavour", price: 44900, flavour: 1 },
  ...[0, 4, 2].map(make("protein", "Protein", "Plant protein powder, 500 g", 129900)),
  ...[3, 1, 4].map(make("bites", "Bites", "Bite-size pieces, 120 g", 19900)),
  ...[0, 2].map(make("butter", "Butter", "Smooth nut butter, 250 g", 34900)),
  { id: "shakers-3", type: "shakers", name: "Mint Shaker", note: "600 ml, with a flip lid", price: 39900, flavour: 3 },
  { id: "shakers-1", type: "shakers", name: "Berry Shaker", note: "600 ml, with a flip lid", price: 39900, flavour: 1 },
];

export const barId = (flavour: number) => `bars-${flavour}`;
export const packId = (flavours: number[]) => `pack-${[...flavours].sort((a, b) => a - b).join("-")}`;

export function findProduct(id: string): Product | null {
  const flavours = /^pack-([0-4])-([0-4])-([0-4])$/.exec(id)?.slice(1).map(Number);
  if (flavours) return { id, type: "packs", name: "3 Pack", note: flavours.map((f) => FLAVOURS[f].name).join(", "), price: PACK_PRICE, flavour: flavours[0], flavours };
  return PRODUCTS.find((product) => product.id === id) ?? null;
}
