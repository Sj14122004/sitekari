"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import forms from "@/components/forms/forms.module.css";
import { useShop } from "@/components/layout/ShopProvider";
import { Packets } from "@/components/account/Packets";
import { BAR_BOXES, FIRST_FLAVOUR, FLAVOURS, spriteStyle } from "@/lib/bars/data";
import { cartStore, countItems, MAX_QUANTITY, savings, singleBars, totalPrice, UNKNOWN_CART, type CartItem } from "@/lib/cart";
import { BAR_PRICE, barId, money, PACK_SAVING } from "@/lib/products";
import { packetsOf } from "@/lib/bars/ring-packets";
import { ProductView } from "@/components/shop/ProductView";
import styles from "./cart.module.css";
import { PacketRing } from "./PacketRing";

function Row({ item: { product, quantity }, onFocus }: { item: CartItem; onFocus: (id: string | null) => void }) {
  const { id, name, note, price, flavour } = product;
  const bars = product.flavours ?? (product.type === "bars" ? [flavour] : null), spoken = product.flavours ? `${name} of ${note}` : name;
  return (
    <li className={styles.row} onPointerEnter={() => onFocus(id)} onPointerLeave={() => onFocus(null)} onFocus={() => onFocus(id)} onBlur={() => onFocus(null)}>
      <span className={styles.pictures} style={{ "--c": FLAVOURS[flavour].colour } as CSSProperties}>
        {bars ? bars.map((f, n) => <i key={n} className="spr" style={spriteStyle(BAR_BOXES[f], 4)} />) : <ProductView id={id} className={styles.model} />}
      </span>
      <div className={styles.name}>
        <h2>{name}</h2>
        <p>{product.flavours ? note : `${money(price)} each`}</p>
      </div>
      <div className={styles.stepper}>
        <button type="button" aria-label={quantity === 1 ? `Remove ${spoken}` : `One less ${spoken}`} onClick={() => cartStore.setQuantity(id, quantity - 1)}>−</button>
        <output aria-label={`Quantity of ${spoken}`}>{quantity}</output>
        <button type="button" aria-label={`One more ${spoken}`} disabled={quantity >= MAX_QUANTITY} onClick={() => cartStore.setQuantity(id, quantity + 1)}>+</button>
      </div>
      <strong className={styles.price}>{money(price * quantity)}</strong>
      <button type="button" className={styles.remove} aria-label={`Remove all ${spoken}`} onClick={() => cartStore.setQuantity(id, 0)}>
        <svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </button>
    </li>
  );
}

export function CartPage() {
  const { cart } = useShop();
  const [front, setFront] = useState<number>(FIRST_FLAVOUR);
  const [focused, setFocused] = useState<string | null>(null);
  const onFront = useCallback((flavour: number) => setFront(flavour), []);
  const loading = cart === UNKNOWN_CART, count = countItems(cart);
  const singles = countItems(singleBars(cart)), saved = savings(cart), packets = useMemo(() => packetsOf(cart), [cart]), colour = FLAVOURS[front].colour;
  useEffect(() => { document.documentElement.style.setProperty("--flav", colour); }, [colour]);

  return (
    <main className={styles.page}>
      <div className="rings" />
      <div className={styles.grid}>
        <div className={styles.stage}>
          <h1 className="disp">Your cart</h1>
          {count > 0 ? <PacketRing packets={packets} focused={focused} onFront={onFront} button="Flip it" /> : <div className={styles.idle}><Packets /></div>}
        </div>
        <div className={styles.card}>
          {loading ? <p role="status">Loading your cart</p> : count === 0 ? (
            <>
              <h2 className={styles.empty}>Your cart is empty</h2>
              <p>Pick a flavour below and watch it drop in.</p>
            </>
          ) : (
            <ul className={styles.rows}>{cart.map((item) => <Row key={item.product.id} item={item} onFocus={setFocused} />)}</ul>
          )}
          <div>
            <h2 className={styles.label}>Add a bar, {money(BAR_PRICE)} each</h2>
            <div className={styles.quick}>
              {FLAVOURS.map(({ name, colour }, f) => (
                <button key={name} type="button" style={{ background: colour }} aria-label={`Add ${name}`} title={name} onClick={() => cartStore.add(barId(f))}>
                  <i className="spr" style={spriteStyle(BAR_BOXES[f], 4)} />
                </button>
              ))}
            </div>
          </div>
          {singles >= 3 && (
            <button type="button" className={`${forms.button} ${forms.line}`} onClick={() => cartStore.packSingles()}>Make a 3 pack, save {money(PACK_SAVING)}</button>
          )}
          {count > 0 && (
            <dl className={styles.total} aria-live="polite">
              {saved > 0 && <div><dt>You save</dt><dd>{money(saved)}</dd></div>}
              <div className={styles.sum}><dt>Total</dt><dd className="disp">{money(totalPrice(cart))}</dd></div>
            </dl>
          )}
          {count > 0 && <Link className={`${forms.button} ${forms.ink}`} href="/checkout">Checkout</Link>}
          <Link className={`${forms.button} ${count ? forms.line : forms.ink}`} href="/shop">{count ? "Keep shopping" : "Go to the shop"}</Link>
        </div>
      </div>
    </main>
  );
}
