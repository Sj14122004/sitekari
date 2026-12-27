"use client";

import { useEffect, useRef, useState } from "react";
import { BAR_BOXES, BIT_BOXES, spriteStyle } from "@/lib/bars/data";
import { prefersReducedMotion } from "@/lib/bars/motion";
import type { Packet } from "@/lib/bars/ring-packets";
import { loading } from "@/lib/loading";
import type { RingStage } from "@/lib/bars/ring-stage";
import styles from "./cart.module.css";

/** Ingredients of the flavour burst out where its packet lands. */
function burst(parent: HTMLElement, flavour: number) {
  if (prefersReducedMotion()) return;
  const [, , w, h] = BIT_BOXES[flavour];
  for (let n = 0; n < 6; n++) {
    const bit = document.createElement("i"), size = 34 + Math.random() * 34, angle = Math.PI * (1.1 + (n / 5) * 0.8), reach = 130 + Math.random() * 120;
    bit.className = `spr ${styles.bit}`;
    Object.assign(bit.style, { width: `${size}px`, height: `${(size * h) / w}px` }, spriteStyle(BIT_BOXES[flavour]));
    parent.appendChild(bit);
    const x = Math.cos(angle) * reach, y = Math.sin(angle) * reach, turn = Math.random() * 300 - 150;
    bit.animate([
      { transform: "translate(-50%,-50%) scale(.2)", opacity: 0 },
      { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) scale(1) rotate(${turn}deg)`, opacity: 1, offset: 0.4, easing: "ease-in" },
      { transform: `translate(calc(-50% + ${x * 1.25}px),calc(-50% + ${y + 260}px)) scale(.7) rotate(${turn * 2}deg)`, opacity: 0 },
    ], { duration: 1100, easing: "ease-out" }).onfinish = () => bit.remove();
  }
}

/** Products on a 3D turntable. `packets` must keep its identity while nothing changes. */
export function PacketRing({ packets, focused = null, onFront, button }: { packets: Packet[]; focused?: string | null; onFront: (flavour: number) => void; button: string }) {
  const rootRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<RingStage | null>(null);
  const [flat, setFlat] = useState(false); // no WebGL: plain pictures instead

  useEffect(() => {
    let live = true, made: RingStage | null = null;
    const opening = import("@/lib/bars/ring-stage")
      .then(({ createRingStage }) => {
        if (!live || !canvasRef.current) return null;
        return createRingStage(canvasRef.current, { onFront, onLand: (flavour) => { if (rootRef.current) burst(rootRef.current, flavour); } });
      })
      .then((next) => {
        if (!next) return;
        if (!live) { next.dispose(); return; }
        made = next;
        setStage(next);
      })
      .catch((error) => { console.error("The 3D products could not start", error); if (live) setFlat(true); });
    void loading.track(opening);
    return () => { live = false; made?.dispose(); };
  }, [onFront]);

  useEffect(() => { stage?.setPackets(packets); }, [stage, packets]);
  useEffect(() => { stage?.focus(focused); }, [stage, focused]);

  return (
    <div ref={rootRef} className={styles.ring}>
      {flat ? (
        <div className={styles.flat} aria-hidden="true">{packets.slice(0, 5).map(({ key, flavour }) => <i key={key} className="spr" style={spriteStyle(BAR_BOXES[flavour], 4)} />)}</div>
      ) : (
        <>
          <canvas ref={canvasRef} aria-hidden="true" />
          <button type="button" className={styles.flip} onClick={() => stage?.flip()} disabled={!stage}>{button}</button>
        </>
      )}
    </div>
  );
}
