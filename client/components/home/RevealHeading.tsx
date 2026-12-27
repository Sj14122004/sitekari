"use client";

import type { ReactNode } from "react";
import { useInView } from "./useInView";

/** A section heading whose lines slide up one after another. */
export function RevealHeading({ lines }: { lines: ReactNode[] }) {
  const [ref, inView] = useInView<HTMLHeadingElement>();
  return (
    <h2 ref={ref} className={`disp rv${inView ? " in" : ""}`}>
      {lines.map((line, i) => <span className="ln2" key={i}><span>{line}</span></span>)}
    </h2>
  );
}
