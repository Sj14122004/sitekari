"use client";

import { useEffect, useState } from "react";
import { FIRST_FLAVOUR, FLAVOURS } from "@/lib/bars/data";
import { prefersReducedMotion } from "@/lib/bars/motion";
import { countText, titleHTML } from "@/lib/bars/text";
import { useHome } from "./HomeContext";

// The stage changes these texts letter by letter, so React only writes them once.
const firstTitle = { __html: titleHTML(FLAVOURS[FIRST_FLAVOUR].name.toUpperCase()) };
const firstCount = { __html: countText(FIRST_FLAVOUR) };

export function Hero() {
  const { stageRef } = useHome();
  const [autoplay, setAutoplay] = useState(true);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser knows this setting
    if (prefersReducedMotion()) setAutoplay(false);
  }, []);
  function toggleAutoplay() {
    stageRef.current?.setAutoplay(!autoplay);
    setAutoplay(!autoplay);
  }

  return (
    <section className="hero" id="flavors" aria-label="Flavours" tabIndex={-1}>
      <div className="reveal" id="reveal" />
      <div className="rings" id="rings" />
      <div className="bits" id="bits" />
      <div className="arc" id="arc" />
      <button className="play" id="play" type="button" aria-label="Next flavour" onClick={() => stageRef.current?.next()}>
        <svg viewBox="0 0 16 16"><path d="M2.5 8h10.5M8.6 3.4 13.2 8l-4.6 4.6" fill="none" stroke="#1c1a1f" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <h1 className="title disp" id="title" aria-live="polite" dangerouslySetInnerHTML={firstTitle} />
      <div className="count disp" id="count" aria-hidden="true" dangerouslySetInnerHTML={firstCount} />
      <button className={`auto${autoplay ? "" : " off"}`} id="auto" type="button" aria-pressed={autoplay} aria-label="Autoplay flavours" onClick={toggleAutoplay}>
        <i>
          <svg className="pa" viewBox="0 0 10 10"><rect x="1.5" y="1" width="2.4" height="8" rx=".6" /><rect x="6.1" y="1" width="2.4" height="8" rx=".6" /></svg>
          <svg className="pl" viewBox="0 0 10 10"><path d="M2.4 1v8L9 5z" /></svg>
        </i>
        Autoplay
      </button>
    </section>
  );
}
