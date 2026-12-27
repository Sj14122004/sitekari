import { BAR_PRICE, findProduct, packId, PACK_PRICE, type Product } from "@/lib/products";

export interface CartItem { product: Product; quantity: number }
export const MAX_QUANTITY = 20;

export const countItems = (items: CartItem[]) => items.reduce((sum, item) => sum + item.quantity, 0);
export const totalPrice = (items: CartItem[]) => items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
export const singleBars = (items: CartItem[]) => items.filter((item) => item.product.type === "bars");
export const savings = (items: CartItem[]) => items.reduce((sum, item) => sum + (item.product.flavours ? (BAR_PRICE * 3 - PACK_PRICE) * item.quantity : 0), 0);

/** The cart lives in this browser, so it survives a refresh. Only ids and quantities are saved, never prices. */
const KEY = "sitekari-cart";
/** What the server renders: the cart is not known yet. */
export const UNKNOWN_CART: CartItem[] = [];
let items: CartItem[] | null = null;
const listeners = new Set<() => void>();

function read(): CartItem[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved.flatMap((entry) => {
      const product = findProduct(String(entry?.id)), quantity: unknown = entry?.quantity;
      if (!product || !Number.isInteger(quantity) || (quantity as number) < 1) return [];
      return [{ product, quantity: Math.min(MAX_QUANTITY, quantity as number) }];
    });
  } catch { return []; }
}
function write(next: CartItem[]) {
  items = next;
  try { localStorage.setItem(KEY, JSON.stringify(next.map(({ product, quantity }) => ({ id: product.id, quantity })))); } catch { /* storage is off: the cart lasts until the page closes */ }
  listeners.forEach((listener) => listener());
}
const quantityOf = (id: string) => cartStore.get().find((item) => item.product.id === id)?.quantity ?? 0;

export const cartStore = {
  get: () => (items ??= read()),
  subscribe(listener: () => void) {
    const otherTab = (e: StorageEvent) => { if (e.key === KEY) { items = read(); listener(); } };
    listeners.add(listener);
    addEventListener("storage", otherTab);
    return () => { listeners.delete(listener); removeEventListener("storage", otherTab); };
  },
  add(id: string) {
    const product = findProduct(id);
    if (!product) return;
    if (quantityOf(id)) cartStore.setQuantity(id, quantityOf(id) + 1);
    else write([...cartStore.get(), { product, quantity: 1 }]);
  },
  /** Zero takes the item out. */
  setQuantity(id: string, quantity: number) {
    write(cartStore.get().flatMap((item) => (item.product.id !== id ? [item] : quantity < 1 ? [] : [{ ...item, quantity: Math.min(MAX_QUANTITY, quantity) }])));
  },
  clear: () => write([]),
  /** Turns the first three single bars into a 3 pack. */
  packSingles() {
    const picked = singleBars(cartStore.get()).flatMap((item) => Array<Product>(item.quantity).fill(item.product)).slice(0, 3);
    if (picked.length < 3) return;
    for (const { id } of picked) cartStore.setQuantity(id, quantityOf(id) - 1);
    cartStore.add(packId(picked.map((product) => product.flavour)));
  },
};
