"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import forms from "@/components/forms/forms.module.css";
import { useAuth } from "@/components/layout/AuthProvider";
import { useShop } from "@/components/layout/ShopProvider";
import { ProductView } from "@/components/shop/ProductView";
import { FLAVOURS } from "@/lib/bars/data";
import { totalPrice } from "@/lib/cart";
import { barId, findProduct, money } from "@/lib/products";
import styles from "./account.module.css";
import { OrderList } from "./OrderList";
import { ProfileDetails } from "./ProfileDetails";

const month = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });

export function ProfilePage({ googleConnected }: { googleConnected: boolean }) {
  const { user } = useAuth(), { cart, cartCount } = useShop();
  const shown = [...new Set(cart.flatMap(({ product }) => product.flavours?.map(barId) ?? [product.id]))].slice(0, 5).flatMap((id) => findProduct(id) ?? []);
  return (
    <main className={styles.page}>
      <div className="rings" />
      <div className={`${styles.grid} ${styles.top}`}>
        <div className={styles.intro}>
          <h1 className="disp">My profile</h1>
          {user && (
            <div className={styles.person}>
              <span className={`disp ${styles.avatar}`} aria-hidden="true">{user.name.charAt(0)}</span>
              <div><strong>{user.name}</strong><p>{user.email}</p><p>Member since {month.format(new Date(user.joined))}</p></div>
            </div>
          )}
          {user && (
            <section className={styles.cart} aria-label="Your cart">
              <div className={styles.cartBars}>
                {shown.map(({ id, flavour }, i) => <span key={id} style={{ "--c": FLAVOURS[flavour].colour } as CSSProperties}><ProductView id={id} order={i} className={styles.cartView} /></span>)}
              </div>
              <p>{cartCount ? `${cartCount} ${cartCount === 1 ? "item" : "items"} in your cart, ${money(totalPrice(cart))}` : "Your cart is empty."}</p>
              <Link className={`${forms.button} ${forms.ink}`} href={cartCount ? "/cart" : "/shop"}>{cartCount ? "Open cart" : "Go to the shop"}</Link>
            </section>
          )}
          {user && <OrderList key={user.id} />}
        </div>
        <div className={styles.card}>
          <h2 className={styles.heading}>Your details</h2>
          <ProfileDetails googleConnected={googleConnected} />
          {user && <p><Link className={forms.link} href="/forgot-password">Change password by email</Link></p>}
        </div>
      </div>
    </main>
  );
}
