import { barId, type Product } from "@/lib/products";

/** One thing on the ring: `item` is the cart row it belongs to, `model` the product to show. */
export interface Packet { key: string; item: string; model: string; flavour: number }
/** Most products the ring shows at once. */
export const RING_SIZE = 10;

/** What stands on the ring: one of everything first, then the extras, grouped by item. A 3 pack shows its three bars. */
export function packetsOf(items: { product: Product; quantity: number }[]): Packet[] {
  const all = items.flatMap(({ product, quantity }, order) => Array.from({ length: quantity }, (_, copy) =>
    (product.flavours ?? [product.flavour]).map((flavour, n) => ({ key: `${product.id}/${copy}/${n}`, item: product.id, model: product.flavours ? barId(flavour) : product.id, flavour, order, copy }))).flat());
  return all.sort((a, b) => a.copy - b.copy).slice(0, RING_SIZE).sort((a, b) => a.order - b.order);
}
