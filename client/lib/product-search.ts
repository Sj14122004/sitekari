import { FLAVOURS } from "@/lib/bars/data";
import { PRODUCTS, TYPES, type Product, type ProductType } from "@/lib/products";

export type Sort = "featured" | "low" | "high" | "name";
export interface Filter { text?: string; type?: ProductType | null; flavour?: number | null; sort?: Sort }

/** The box holds every flavour; a shaker only has the colour of one. */
const flavoursOf = (product: Product) => (product.id === "packs-all" ? FLAVOURS.map((_, i) => i) : [product.flavour]);
const words = new Map(PRODUCTS.map((product) => [product.id, [
  product.name, product.note, TYPES.find(({ id }) => id === product.type)?.label, FLAVOURS[product.flavour].name,
  ...(product.type === "shakers" ? [] : flavoursOf(product).map((f) => `${FLAVOURS[f].name} ${FLAVOURS[f].ingredients}`)),
].join(" ").toLowerCase()]));

/** Every word typed has to match a name, type, flavour or ingredient. */
export function findProducts({ text = "", type = null, flavour = null, sort = "featured" }: Filter): Product[] {
  const wanted = text.toLowerCase().split(/\s+/).filter(Boolean);
  const found = PRODUCTS.filter((product) => (!type || product.type === type) && (flavour === null || flavoursOf(product).includes(flavour)) && wanted.every((word) => words.get(product.id)!.includes(word)));
  if (sort === "low") found.sort((a, b) => a.price - b.price);
  if (sort === "high") found.sort((a, b) => b.price - a.price);
  if (sort === "name") found.sort((a, b) => a.name.localeCompare(b.name));
  return found;
}
/** The header search announces the product it opens, so that the shop can drop filters that would hide it. */
export const SHOW_PRODUCT = "sitekari-show-product";
