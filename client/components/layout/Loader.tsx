"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useState, type CSSProperties } from "react";
import { preload } from "react-dom";
import { loading } from "@/lib/loading";
import styles from "./Loader.module.css";

/** Long enough to be seen as an animation instead of a flicker, and a limit so that a slow connection never locks anyone out. */
const SHORTEST = 650, SETTLE = 1500, LONGEST = 9000, FADE = 450;
const ART = "/loader-packets.webp";

/** The packet is a puffed wrapper made of upright strips: flat at both edges and fullest in the middle. */
const WIDTH = 190, DEPTH = 21, STRIPS = 14, TURN = 3.2, OVERLAP = 1.6;
const height = (x: number) => DEPTH * Math.sqrt(Math.max(0, 1 - (2 * x / WIDTH) ** 2)) ** 1.4;
const strips = Array.from({ length: STRIPS }, (_, i) => {
  const step = WIDTH / STRIPS, left = -WIDTH / 2 + i * step, from = height(left), to = height(left + step), angle = -Math.atan2(to - from, step) * 180 / Math.PI;
  return { angle, left: i * step, width: Math.hypot(step, to - from) + OVERLAP, middle: left + step / 2, out: (from + to) / 2 };
});
const px = (n: number) => `${n.toFixed(2)}px`;

/**
 * Covers each page until its 3D products are ready and the browser draws smoothly again.
 * The packet turns with CSS alone, so it keeps moving while the page is busy loading.
 * It must stay after the page in the layout: its effects then run after the page has reported what it loads.
 */
export function Loader() {
  preload(ART, { as: "image", fetchPriority: "high" });
  const path = usePathname();
  const [shown, setShown] = useState<string | null>(null); // the page that is ready to be seen
  const [faded, setFaded] = useState<string | null>(null);

  useLayoutEffect(() => { loading.cover(); }, [path]);
  useEffect(() => {
    const start = performance.now();
    let frame = 0, last = start, calm = 0, timer = 0, loaded = 0;
    const fonts = { ready: false };
    document.fonts.ready.then(() => { fonts.ready = true; });
    function check(now: number) {
      const quick = now - last < 40;
      last = now;
      const ready = !loading.busy() && fonts.ready, time = now - start;
      if (!ready) loaded = 0; else loaded ||= now;
      calm = ready && quick ? calm + 1 : 0;
      // a slow device may never draw calmly, so it only waits for that a little longer
      if (((calm >= 6 || (loaded && now - loaded > SETTLE)) && time >= SHORTEST) || time >= LONGEST) {
        loading.lift();
        setShown(path);
        timer = window.setTimeout(() => setFaded(path), FADE);
      } else frame = requestAnimationFrame(check);
    }
    frame = requestAnimationFrame(check);
    // a hidden tab draws no frames, so it must not depend on them
    const limit = window.setTimeout(() => { if (loading.covered()) { cancelAnimationFrame(frame); loading.lift(); setShown(path); setFaded(path); } }, LONGEST + 500);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer); window.clearTimeout(limit); };
  }, [path]);

  if (faded === path) return null;
  return (
    <div className={styles.loader} data-leaving={shown === path} role="status" id="loader">
      <noscript><style>{"#loader{display:none!important}"}</style></noscript>
      <div className="rings" />
      <div className={styles.stage} aria-hidden="true">
        <div className={styles.packet}>
          <b className={styles.core} />
          {[0, 1].map((side) => (
            <div key={side} className={styles.side} style={{ transform: `rotateY(${side * 180}deg)` }}>
              {strips.map(({ angle, left, width, middle, out }) => (
                <i key={left} style={{
                  width: px(width), marginLeft: px(-width / 2), transform: `translate3d(${px(middle)},0,${px(out)}) rotateY(${angle.toFixed(2)}deg)`,
                  "--x": px(OVERLAP / 2 - left - side * WIDTH), "--late": `${(-TURN * (1 + (side * 180 + angle) / 360)).toFixed(3)}s`,
                } as CSSProperties} />
              ))}
            </div>
          ))}
        </div>
        <span className={styles.shadow} />
      </div>
      <p className={styles.text}>Loading</p>
    </div>
  );
}
