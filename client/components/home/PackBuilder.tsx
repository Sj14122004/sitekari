"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useShop } from "@/components/layout/ShopProvider";
import { BAR_BOXES, FIRST_FLAVOUR, FLAVOURS, spriteStyle } from "@/lib/bars/data";
import { hexToRgba, mod, prefersReducedMotion } from "@/lib/bars/motion";
import { money, PACK_PRICE, PACK_SAVING, packId } from "@/lib/products";
import { FlavourName } from "./FlavourName";
import { flyToCart } from "./fly-to-cart";
import { useHome } from "./HomeContext";
import { RevealHeading } from "./RevealHeading";

const SLOTS = [[0.502, 0.37], [0.348, 0.593], [0.648, 0.593]] as const;
const EMPTY_GLOW = "#94bdb4";

interface Pack {
  /** the flavour in each slot, or null */
  slots: (number | null)[];
  /** the flavour each slot showed last, so a removed bar can fade out */
  shown: (number | null)[];
  lastPick: number;
}
const emptyPack: Pack = { slots: [null, null, null], shown: [null, null, null], lastPick: FIRST_FLAVOUR };
const fill = (pack: Pack, slot: number, flavour: number, lastPick: number): Pack => ({
  slots: pack.slots.with(slot, flavour), shown: pack.shown.with(slot, flavour), lastPick,
});

export function PackBuilder() {
  const { flavour } = useHome(), { cartRef, addToCart } = useShop();
  const [pack, setPack] = useState(emptyPack);
  const [done, setDone] = useState(false);
  const sectionRef = useRef<HTMLElement>(null), glowRef = useRef<HTMLDivElement>(null);
  const barRefs = useRef<(HTMLElement | null)[]>([]);
  const touched = useRef(false), flavourRef = useRef(flavour), timers = useRef<number[]>([]);

  useEffect(() => { flavourRef.current = flavour; }, [flavour]);

  // the 3 pack starts full: the chosen flavour plus the next two
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const pending = timers.current;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      if (touched.current) return;
      const first = flavourRef.current;
      SLOTS.forEach((_, n) => pending.push(window.setTimeout(() => {
        if (!touched.current) setPack((now) => fill(now, n, mod(first + n, 5), first));
      }, prefersReducedMotion() ? 0 : 250 + n * 160)));
    }, { threshold: 0.3 });
    observer.observe(section);
    return () => { observer.disconnect(); pending.forEach(clearTimeout); pending.length = 0; };
  }, []);

  useEffect(() => {
    glowRef.current?.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: prefersReducedMotion() ? 0 : 600, easing: "ease-out" });
  }, [pack, done]);

  const filled = pack.slots.filter((slot) => slot !== null);
  const full = filled.length === SLOTS.length;
  const glow = filled.length ? FLAVOURS[filled.includes(pack.lastPick) ? pack.lastPick : filled[filled.length - 1]].colour : EMPTY_GLOW;

  function add(pick: number) {
    const slot = pack.slots.indexOf(null);
    if (slot < 0) return;
    touched.current = true;
    setDone(false);
    setPack(fill(pack, slot, pick, pick));
  }
  function remove(slot: number) {
    if (pack.slots[slot] === null) return;
    touched.current = true;
    setDone(false);
    setPack({ ...pack, slots: pack.slots.with(slot, null) });
  }
  function buy() {
    if (!full) return;
    flyToCart(cartRef.current, barRefs.current, () => addToCart(packId(filled)));
    touched.current = true;
    // the pack empties so a new one can be picked
    timers.current.push(window.setTimeout(() => {
      setPack((now) => ({ ...now, slots: [null, null, null] }));
      setDone(true);
      timers.current.push(window.setTimeout(() => setDone(false), 1600));
    }, prefersReducedMotion() ? 0 : 60));
  }

  return (
    <section ref={sectionRef} className="build" id="range" aria-label="Build your 3 pack">
      <RevealHeading lines={["Build your", <><span className="box">3</span>pack &amp;</>, `Save ${money(PACK_SAVING)}`]} />
      <div ref={glowRef} className="glow" id="glow" style={{ "--g": hexToRgba(glow, 0.72) } as CSSProperties}>
        {SLOTS.map(([left, top], n) => {
          const inSlot = pack.slots[n], shown = pack.shown[n];
          return (
            <div key={n} className={`slot${inSlot !== null ? " full" : ""}`} style={{ left: `${left * 100}%`, top: `${top * 100}%` }}>
              <i ref={(el) => { barRefs.current[n] = el; }} className="spr" style={shown === null ? undefined : spriteStyle(BAR_BOXES[shown], 4)} />
              <button type="button" aria-label={inSlot !== null ? `Remove ${FLAVOURS[inSlot].name}` : `Empty slot ${n + 1}`} onClick={() => remove(n)}>
                <svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              </button>
            </div>
          );
        })}
      </div>
      <div className="thumbs" id="thumbs">
        {FLAVOURS.map(({ name, colour }, i) => {
          const picked = filled.filter((slot) => slot === i).length;
          return (
            <button key={name} type="button" className="th" style={{ "--c": colour } as CSSProperties} aria-label={`Add ${name}`} onClick={() => add(i)}>
              <span className="sq"><i className="spr" style={spriteStyle(BAR_BOXES[i], 4)} /></span>
              <b><FlavourName name={name} /></b>
              <span className={`ck${picked ? " on" : ""}`}>
                {picked === 1 && <svg viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.6l4.6-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                {picked > 1 && picked}
              </span>
            </button>
          );
        })}
      </div>
      <button className={`buy${done ? " done" : ""}`} id="buy" type="button" disabled={done || !full} onClick={buy}>
        <span id="buyLabel">{done ? "Added to cart" : full ? "Add to cart" : `Pick ${SLOTS.length - filled.length} more`}</span>
        <span className="pr">{money(PACK_PRICE)}</span>
      </button>
    </section>
  );
}
