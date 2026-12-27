"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PacketRing } from "@/components/cart/PacketRing";
import forms from "@/components/forms/forms.module.css";
import { flyToCart } from "@/components/home/fly-to-cart";
import { useShop } from "@/components/layout/ShopProvider";
import { ProductView } from "@/components/shop/ProductView";
import { FLAVOURS } from "@/lib/bars/data";
import type { Packet } from "@/lib/bars/ring-packets";
import type { ShelfItem } from "@/lib/bars/shelf-stage";
import { BAR_PRICE, barId, findProduct, money, PACK_PRICE, PACK_SAVING, packId } from "@/lib/products";
import styles from "./pages.module.css";

const BOX = findProduct("packs-all")!;
interface Pick { flavour: number; key: number }

export function OffersPage() {
  const { cartRef, addToCart } = useShop();
  const [picks, setPicks] = useState<Pick[]>([{ flavour: 1, key: 0 }, { flavour: 4, key: 1 }, { flavour: 3, key: 2 }]);
  const [front, setFront] = useState(1);
  const nextKey = useRef(3), pack = useRef<HTMLDivElement>(null), box = useRef<HTMLCanvasElement>(null), boxItem = useRef<ShelfItem>(null);
  const onFront = useCallback((flavour: number) => setFront(flavour), []);
  const packets = useMemo<Packet[]>(() => picks.map(({ flavour, key }) => ({ key: `pick-${key}`, item: `pick-${key}`, model: barId(flavour), flavour })), [picks]);
  const colour = FLAVOURS[front].colour;
  useEffect(() => { document.documentElement.style.setProperty("--flav", colour); }, [colour]);

  /** The newest pick replaces the oldest one, so the pack is always complete. */
  function pick(flavour: number) {
    const key = nextKey.current++;
    setPicks((now) => [...now.slice(1), { flavour, key }]);
  }
  return (
    <main className={styles.page}>
      <section className={styles.offer}>
        <div className="rings" />
        <div ref={pack} className={styles.stage}><PacketRing packets={packets} onFront={onFront} button="Flip it" /></div>
        <div className={styles.copy}>
          <h1 className="disp">Any three for {money(PACK_PRICE)}</h1>
          <p>Three single bars cost {money(BAR_PRICE * 3)}. In a pack you save {money(PACK_SAVING)}, and you can repeat a flavour.</p>
          <div className={styles.picker} role="group" aria-label="Pick your three flavours">
            {FLAVOURS.map(({ name, colour: dot }, f) => {
              const count = picks.filter(({ flavour }) => flavour === f).length;
              return <button key={name} type="button" onClick={() => pick(f)} aria-label={`Put ${name} in the pack, ${count} in it now`}><i style={{ background: dot }} />{name}{count > 0 && <b>{count}</b>}</button>;
            })}
          </div>
          <button type="button" className={`${forms.button} ${forms.ink} ${styles.add}`} onClick={() => flyToCart(cartRef.current, [pack.current?.querySelector("canvas") ?? null], () => addToCart(packId(picks.map(({ flavour }) => flavour))))}>Add this pack, {money(PACK_PRICE)}</button>
        </div>
      </section>
      <section className={`${styles.offer} ${styles.cream}`}>
        <div className={styles.copy}>
          <h2 className="disp">All five for {money(BOX.price)}</h2>
          <p>One bar of every flavour in one box. Bought one by one they cost {money(BAR_PRICE * 5)}, so the box saves {money(BAR_PRICE * 5 - BOX.price)}.</p>
          <button type="button" className={`${forms.button} ${forms.ink} ${styles.add}`} onClick={() => { boxItem.current?.spin(); flyToCart(cartRef.current, [box.current], () => addToCart(BOX.id)); }}>Add the box, {money(BOX.price)}</button>
        </div>
        <ProductView id={BOX.id} className={styles.box} canvasRef={box} itemRef={boxItem} />
      </section>
    </main>
  );
}
