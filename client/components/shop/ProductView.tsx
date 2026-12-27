"use client";

import { useEffect, useRef, type Ref, type RefObject } from "react";
import { loading } from "@/lib/loading";
import type { ShelfItem } from "@/lib/bars/shelf-stage";

/** A product in 3D. Decoration for screen readers: the name is always written next to it. */
export function ProductView({ id, order = 0, className, itemRef, canvasRef }: { id: string; order?: number; className?: string; itemRef?: RefObject<ShelfItem | null>; canvasRef?: Ref<HTMLCanvasElement> }) {
  const holder = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const canvas = holder.current?.querySelector("canvas");
    if (!canvas) return;
    let live = true, item: ShelfItem | null = null;
    const opening = import("@/lib/bars/shelf-stage").then(({ showProduct }) => (live ? showProduct(canvas, id, order) : null)).then((shown) => {
      if (!shown) return;
      if (!live) { shown.remove(); return; }
      item = shown;
      if (itemRef) itemRef.current = shown;
    }).catch((error) => console.error("A product could not be drawn in 3D", error));
    void loading.track(opening);
    return () => { live = false; item?.remove(); if (itemRef) itemRef.current = null; };
  }, [id, order, itemRef]);
  return <span ref={holder} className={className} aria-hidden="true"><canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} /></span>;
}
