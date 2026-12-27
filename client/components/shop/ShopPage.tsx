"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { PacketRing } from "@/components/cart/PacketRing";
import { flyToCart } from "@/components/home/fly-to-cart";
import { useShop } from "@/components/layout/ShopProvider";
import { FLAVOURS } from "@/lib/bars/data";
import { hasFinePointer } from "@/lib/bars/motion";
import type { Packet } from "@/lib/bars/ring-packets";
import type { ShelfItem } from "@/lib/bars/shelf-stage";
import { findProducts, SHOW_PRODUCT, type Sort } from "@/lib/product-search";
import { money, PRODUCTS, TYPES, type Product, type ProductType } from "@/lib/products";
import { ProductView } from "./ProductView";
import styles from "./shop.module.css";

const HERO: Packet[] = ["protein-4", "bars-1", "butter-2", "shakers-3", "packs-all", "bites-4", "bars-0"].map((model) => ({
  key: model, item: model, model, flavour: PRODUCTS.find(({ id }) => id === model)!.flavour,
}));

function ProductCard({ product, order }: { product: Product; order: number }) {
  const { cartRef, addToCart } = useShop();
  const item = useRef<ShelfItem>(null), canvas = useRef<HTMLCanvasElement>(null);
  function lean(e: PointerEvent<HTMLElement>) {
    if (!hasFinePointer()) return;
    const r = e.currentTarget.getBoundingClientRect();
    item.current?.tilt((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
  }
  function add() {
    item.current?.spin();
    flyToCart(cartRef.current, [canvas.current], () => addToCart(product.id));
  }
  return (
    <article id={product.id} className={styles.card} style={{ "--c": FLAVOURS[product.flavour].colour } as CSSProperties} onPointerMove={lean} onPointerLeave={() => item.current?.tilt(0, 0)}>
      <ProductView id={product.id} order={order} className={styles.view} itemRef={item} canvasRef={canvas} />
      <h2>{product.name}</h2>
      <p>{product.note}</p>
      <div className={styles.buy}>
        <strong>{money(product.price)}</strong>
        <button type="button" onClick={add} aria-label={`Add ${product.name} to the cart`}>Add to cart</button>
      </div>
    </article>
  );
}

export function ShopPage({ type }: { type: ProductType | null }) {
  const [front, setFront] = useState(HERO[0].flavour);
  const onFront = useCallback((flavour: number) => setFront(flavour), []);
  const colour = FLAVOURS[front].colour;
  useEffect(() => { document.documentElement.style.setProperty("--flav", colour); }, [colour]);
  const [text, setText] = useState(""), [query, setQuery] = useState(""), [flavour, setFlavour] = useState<number | null>(null), [sort, setSort] = useState<Sort>("featured");
  const shown = findProducts({ text: query, type, flavour, sort });
  function clear() { setText(""); setQuery(""); setFlavour(null); }
  // Waits for a short pause in typing, so the 3D products are not rebuilt at every letter.
  useEffect(() => { const timer = setTimeout(() => setQuery(text), 180); return () => clearTimeout(timer); }, [text]);
  useEffect(() => { addEventListener(SHOW_PRODUCT, clear); return () => removeEventListener(SHOW_PRODUCT, clear); }, []);
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className="rings" />
        <h1 className="disp">The shop</h1>
        <PacketRing packets={HERO} onFront={onFront} button="Turn around" />
      </section>
      <section className={styles.shelf} aria-label="Products">
        <div className={styles.find}>
          <label className={styles.search}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
            <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name, flavour or ingredient" aria-label="Search the shop" maxLength={60} />
          </label>
          <label className={styles.sort}>
            <span>Sort by</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="featured">Featured</option>
              <option value="low">Price, low to high</option>
              <option value="high">Price, high to low</option>
              <option value="name">Name, A to Z</option>
            </select>
          </label>
        </div>
        <nav className={styles.filters} aria-label="Product types">
          {[{ id: null, label: "All" }, ...TYPES].map(({ id, label }) => (
            <Link key={label} href={id ? `/shop?type=${id}` : "/shop"} scroll={false} aria-current={id === type ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
        <div className={styles.filters} role="group" aria-label="Flavours">
          {FLAVOURS.map(({ name, colour: dot }, f) => (
            <button key={name} type="button" aria-pressed={flavour === f} onClick={() => setFlavour(flavour === f ? null : f)}><i style={{ background: dot }} />{name}</button>
          ))}
        </div>
        <p className={styles.count}>
          <span role="status">{shown.length === 1 ? "1 product" : `${shown.length} products`}</span>
          {(text || flavour !== null || type) && <Link href="/shop" scroll={false} onClick={clear}>Clear filters</Link>}
        </p>
        {shown.length === 0 && <p className={styles.none}>Nothing matches these filters. Remove one, or search for cocoa, mint or protein.</p>}
        <div className={styles.cards}>{shown.map((product) => <ProductCard key={product.id} product={product} order={PRODUCTS.indexOf(product)} />)}</div>
      </section>
    </main>
  );
}
