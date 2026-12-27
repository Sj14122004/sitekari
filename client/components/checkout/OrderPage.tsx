"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import account from "@/components/account/account.module.css";
import { PacketRing } from "@/components/cart/PacketRing";
import forms from "@/components/forms/forms.module.css";
import { useAuth } from "@/components/layout/AuthProvider";
import { mailHref, site } from "@/config/site";
import { api, ApiError } from "@/lib/api";
import { packetsOf } from "@/lib/bars/ring-packets";
import { findProduct } from "@/lib/products";
import type { ShopOrder } from "@/lib/types";
import styles from "./checkout.module.css";
import { OrderLines } from "./OrderLines";

const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric" });

export function OrderPage({ id, isNew }: { id: string; isNew: boolean }) {
  const { user, status } = useAuth();
  const router = useRouter();
  const [order, setOrder] = useState<ShopOrder | null>(null);
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const onFront = useCallback(() => {}, []);
  const packets = useMemo(() => packetsOf((order?.items ?? []).flatMap(({ productId, quantity }) => { const product = findProduct(productId); return product ? [{ product, quantity }] : []; })), [order]);

  useEffect(() => { if (status === "ready" && !user) router.replace("/login"); }, [status, user, router]);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    api<{ item: ShopOrder }>(`/shop-orders/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then(({ item }) => { setOrder(item); setProblem(""); })
      .catch((error) => { if (!controller.signal.aborted) setProblem(error instanceof ApiError ? error.message : "Something went wrong. Please try again."); });
    return () => controller.abort();
  }, [id, user, attempt]);

  const paid = order?.paymentStatus === "paid", failure = problem || (status === "failed" ? "We could not reach the server. Refresh the page to try again." : "");
  return (
    <main className={account.page}>
      <div className="rings" />
      <div className={`${account.grid} ${account.top}`}>
        <div className={account.intro}>
          <h1 className="disp">{isNew && paid ? "Order placed" : "Your order"}</h1>
          {packets.length > 0 && <PacketRing packets={packets} onFront={onFront} button="Flip it" />}
          {order && <OrderLines lines={order.items.map((item) => ({ ...item, name: findProduct(item.productId)?.name ?? item.name, id: item.productId }))} total={order.total} />}
        </div>
        <div className={account.card}>
          {failure ? (
            <>
              <p role="alert" className={`${forms.notice} ${forms.bad}`}>{failure}</p>
              <button type="button" className={`${forms.button} ${forms.ink}`} onClick={() => setAttempt(attempt + 1)}>Try again</button>
            </>
          ) : !order ? <p role="status">Loading your order</p> : (
            <>
              <p className={`${forms.notice} ${paid ? forms.good : forms.bad}`}>{paid ? "Paid. Your order is confirmed." : "This order has not been paid."}</p>
              <dl className={styles.facts}>
                {order.orderNumber && <div><dt>Order number</dt><dd>{order.orderNumber}</dd></div>}
                <div><dt>Date</dt><dd>{day.format(new Date(order.paidAt ?? order.createdAt))}</dd></div>
                <div><dt>Deliver to</dt><dd><address className={styles.address}>{order.delivery.name}<br />{order.delivery.address}<br />{order.delivery.city}, {order.delivery.state} {order.delivery.pin}<br />{order.delivery.phone}</address></dd></div>
              </dl>
              <p>Questions? Write to <a className={forms.link} href={mailHref}>{site.email}</a>.</p>
              <Link className={`${forms.button} ${forms.ink}`} href={paid ? "/shop" : "/cart"}>{paid ? "Keep shopping" : "Open cart"}</Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
