"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { PacketRing } from "@/components/cart/PacketRing";
import forms from "@/components/forms/forms.module.css";
import { ProductView } from "@/components/shop/ProductView";
import { FLAVOURS } from "@/lib/bars/data";
import type { Packet } from "@/lib/bars/ring-packets";
import { barId } from "@/lib/products";
import styles from "./pages.module.css";

/** The same facts as on the home page. Each one brings another flavour to the front. */
const STORY = [
  { flavour: 1, title: "Real food, first", text: "Oats, nuts, fruit. Nothing you can’t say." },
  { flavour: 4, title: "Pressed, not baked", text: "Real ingredients. Clean energy." },
  { flavour: 3, title: "Wrapped same day", text: "Cold-pressed at dawn. Sealed by noon." },
  { flavour: 0, title: "12g plant protein", text: "In every bar. No crash." },
] as const;
const PACKETS: Packet[] = FLAVOURS.map((_, f) => ({ key: barId(f), item: barId(f), model: barId(f), flavour: f }));

export function AboutPage() {
  const [step, setStep] = useState(0);
  const story = useRef<HTMLDivElement>(null);
  const onFront = useCallback(() => {}, []);
  const { flavour } = STORY[step], colour = FLAVOURS[flavour].colour;
  useEffect(() => { document.documentElement.style.setProperty("--flav", colour); }, [colour]);
  useEffect(() => {
    const parts = [...(story.current?.children ?? [])];
    const observer = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) if (isIntersecting) setStep(parts.indexOf(target));
    }, { rootMargin: "-50% 0px -50% 0px" });
    parts.forEach((part) => observer.observe(part));
    return () => observer.disconnect();
  }, []);
  return (
    <main className={styles.page}>
      <section className={styles.about}>
        <div className={styles.pinned}>
          <div className="rings" />
          <PacketRing packets={PACKETS} focused={barId(flavour)} onFront={onFront} button="Flip it" />
        </div>
        <div ref={story} className={styles.story}>
          {STORY.map(({ title, text }, i) => {
            const Heading = i ? "h2" : "h1";
            return <div key={title} data-on={i === step}><Heading className="disp">{title}</Heading><p>{text}</p></div>;
          })}
        </div>
      </section>
      <section className={styles.inside}>
        <h2 className="disp">What is inside</h2>
        <ul>
          {FLAVOURS.map(({ name, colour: c, ingredients }, f) => (
            <li key={name} style={{ "--c": c } as CSSProperties}>
              <ProductView id={barId(f)} order={f} className={styles.bar} />
              <h3>{name}</h3>
              <p>{ingredients}</p>
            </li>
          ))}
        </ul>
        <Link className={`${forms.button} ${forms.ink} ${styles.add}`} href="/shop">Go to the shop</Link>
      </section>
    </main>
  );
}
