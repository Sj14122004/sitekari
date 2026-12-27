export interface User { id: string; name: string; email: string; phone: string; joined: string; role: "customer" | "admin" }
/** Money is in paise. */
export interface ShopOrder {
  id: string; items: { productId: string; name: string; price: number; quantity: number }[]; total: number; currency: string;
  delivery: { name: string; phone: string; email: string; address: string; city: string; state: string; pin: string };
  paymentStatus: "pending" | "paid"; orderNumber?: string; paidAt?: string; createdAt: string;
}
