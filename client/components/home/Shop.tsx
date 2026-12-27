"use client";

import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useShop } from "@/components/layout/ShopProvider";
import { BAR_BOXES, FLAVOURS, spriteStyle, type Flavour } from "@/lib/bars/data";
import { hasFinePointer, prefersReducedMotion } from "@/lib/bars/motion";
import { barId } from "@/lib/products";
import { FlavourName } from "./FlavourName";
import { flyToCart } from "./fly-to-cart";
import { useHome } from "./HomeContext";
import { RevealHeading } from "./RevealHeading";
import { useInView } from "./useInView";

function FlavourCard({ flavour, index }: { flavour: Flavour; index: number }) {
  const { flavour: current, stageRef } = useHome(), { cartRef, addToCart } = useShop();
  const [ref, inView] = useInView<HTMLElement>();
  const [pressed, setPressed] = useState(false);
  const barRef = useRef<HTMLElement>(null);
  const live = current === index; // the 3D bar lands on this card

  function lean(e: PointerEvent<HTMLElement>) {
    if (!hasFinePointer() || prefersReducedMotion()) return;
    const card = e.currentTarget, r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    stageRef.current?.setTilt(index, x, y);
    card.style.transition = "transform .15s ease-out,box-shadow .5s";
    card.style.transform = `translateY(-8px) rotateX(${-y * 12}deg) rotateY(${x * 12}deg)`;
    card.style.boxShadow = "0 24px 40px -18px rgba(40,30,20,.35)";
  }
  function leave(e: PointerEvent<HTMLElement>) {
    setPressed(false);
    stageRef.current?.setTilt(index, 0, 0);
    const { style } = e.currentTarget;
    if (style.transform) style.transition = style.transform = style.boxShadow = "";
  }
  function poke() {
    const bar = barRef.current;
    if (live) { stageRef.current?.poke(); return; }
    if (!bar) return;
    bar.classList.remove("poke");
    void bar.offsetWidth; // restarts the CSS animation
    bar.classList.add("poke");
  }

  return (
    <article
      ref={ref}
      className={`card fade${inView ? " in" : ""}${live ? " live" : ""}${pressed ? " pressed" : ""}`}
      style={{ "--c": flavour.colour, transitionDelay: `${index * 80}ms` } as CSSProperties}
      onPointerMove={lean}
      onPointerLeave={leave}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onClick={poke}
    >
      <h3 className="disp"><FlavourName name={flavour.name} /></h3>
      <i ref={barRef} className="pk spr" style={spriteStyle(BAR_BOXES[index], 4)} />
      <button
        className="add"
        type="button"
        aria-label={`Add a bag of ${flavour.name} to the cart`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); flyToCart(cartRef.current, [barRef.current], () => addToCart(barId(index))); }}
      >
        <svg viewBox="0 0 16 16"><path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
      </button>
    </article>
  );
}

export function Shop() {
  const [capRef, capInView] = useInView<HTMLParagraphElement>();
  return (
    <section className="grab" id="shop" aria-label="Shop">
      <RevealHeading lines={["Grab", "a bag"]} />
      <p ref={capRef} className={`cap mono fade${capInView ? " in" : ""}`}>
        Five bold flavours. Same<br />real ingredients. Pick your<br />favourite (or try them all).
      </p>
      <div className="cards" id="cards">
        {FLAVOURS.map((flavour, i) => <FlavourCard key={flavour.name} flavour={flavour} index={i} />)}
      </div>
    </section>
  );
}
