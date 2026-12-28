/** What the shop sells, with prices in paise. The server decides every price. Keep this the same as client/lib/products.ts. */
const FLAVOURS = ["Peanut Cocoa", "Berry Oat", "Salted Caramel", "Mint Chip", "Strawberry"];
const PACK_PRICE = 24900;
const PRICES: Record<string, [name: string, price: number]> = {
  ...Object.fromEntries(FLAVOURS.map((name, f) => [`bars-${f}`, [name, 9900]])),
  "packs-all": ["All Five Box", 44900],
  "protein-0": ["Peanut Cocoa Protein", 129900], "protein-4": ["Strawberry Protein", 129900], "protein-2": ["Salted Caramel Protein", 129900],
  "bites-3": ["Mint Chip Bites", 19900], "bites-1": ["Berry Oat Bites", 19900], "bites-4": ["Strawberry Bites", 19900],
  "butter-0": ["Peanut Cocoa Butter", 34900], "butter-2": ["Salted Caramel Butter", 34900],
  "shakers-3": ["Mint Shaker", 39900], "shakers-1": ["Berry Shaker", 39900],
};

export function findProduct(id: string): { name: string; price: number } | null {
  const pack = /^pack-([0-4])-([0-4])-([0-4])$/.exec(id)?.slice(1).map(Number);
  if (pack) return { name: `3 Pack: ${pack.map((f) => FLAVOURS[f]).join(", ")}`, price: PACK_PRICE };
  if (!Object.hasOwn(PRICES, id)) return null;
  const [name, price] = PRICES[id];
  return { name, price };
}

const NOTES: Record<string, string> = {
  bars: "Plant protein bar, 50 g", packs: "One bar of every flavour", protein: "Plant protein powder, 500 g",
  bites: "Bite-size pieces, 120 g", butter: "Smooth nut butter, 250 g", shakers: "600 ml, with a flip lid",
};
/** Everything in the shop except the 3 packs, which people put together themselves. */
export const sampleProducts = () => Object.entries(PRICES).map(([id, [name, price]]) => {
  const type = id.split("-")[0];
  return { id, type, name, note: NOTES[type], price };
});
