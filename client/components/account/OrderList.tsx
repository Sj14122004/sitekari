"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import forms from "@/components/forms/forms.module.css";
import { api } from "@/lib/api";
import { money } from "@/lib/products";
import type { ShopOrder } from "@/lib/types";
import styles from "./account.module.css";

const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" });

interface Page { items: ShopOrder[]; pages: number }

export function OrderList() {
  const [orders, setOrders] = useState<ShopOrder[] | "failed" | null>(null);
  const [page, setPage] = useState(1), [pages, setPages] = useState(1), [more, setMore] = useState<"" | "loading" | "failed">("");
  useEffect(() => {
    const controller = new AbortController();
    api<Page>("/shop-orders", { signal: controller.signal }).then(({ items, pages }) => { setOrders(items); setPages(pages); }).catch(() => { if (!controller.signal.aborted) setOrders("failed"); });
    return () => controller.abort();
  }, []);
  async function showMore() {
    setMore("loading");
    try {
      const next = await api<Page>(`/shop-orders?page=${page + 1}`);
      setOrders((shown) => (Array.isArray(shown) ? [...shown, ...next.items.filter(({ id }) => !shown.some((order) => order.id === id))] : next.items));
      setPage(page + 1); setPages(next.pages); setMore("");
    } catch { setMore("failed"); }
  }
  return (
    <section className={styles.cart} aria-labelledby="orders">
      <h2 id="orders" className={styles.heading}>Your orders</h2>
      {orders === null ? <p role="status">Loading your orders</p> : orders === "failed" ? <p role="alert">Your orders could not load. Refresh the page to try again.</p>
        : !orders.length ? <p>No orders yet.</p> : (
          <ul className={styles.orders}>
            {orders.map((order) => <li key={order.id}><Link className={forms.link} href={`/orders/${order.id}`}>{order.orderNumber}</Link><span>{day.format(new Date(order.paidAt ?? order.createdAt))}</span><strong>{money(order.total)}</strong></li>)}
          </ul>
        )}
      {page < pages && <button type="button" className={`${forms.button} ${forms.line}`} disabled={more === "loading"} onClick={showMore}>{more === "loading" ? "Loading" : "Show older orders"}</button>}
      {more === "failed" && <p role="alert">The older orders could not load. Try again.</p>}
    </section>
  );
}
