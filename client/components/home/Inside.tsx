"use client";

import type { ReactNode } from "react";
import { FIRST_FLAVOUR, STEPS } from "@/lib/bars/data";
import { countText, headingHTML } from "@/lib/bars/text";
import { useHome } from "./HomeContext";

const ICONS: { label: string; icon: ReactNode }[] = [
  { label: "Step 1: real food", icon: <><path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14z" /><path d="M5 19 14 10" /></> },
  { label: "Step 2: pressed", icon: <><ellipse cx="12" cy="6.5" rx="2.6" ry="3.6" /><ellipse cx="8" cy="12" rx="2.6" ry="3.6" transform="rotate(-20 8 12)" /><ellipse cx="16" cy="12" rx="2.6" ry="3.6" transform="rotate(20 16 12)" /><ellipse cx="12" cy="17" rx="2.6" ry="3.6" /></> },
  { label: "Step 3: wrapped", icon: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" /> },
  { label: "Step 4: your flavour", icon: <path d="M13 2.5 5.5 13.5H12l-1 8 7.5-11H12z" /> },
];
// The stage swaps these texts as the steps change, so React only writes them once.
const firstNumber = { __html: countText(0) };
const firstHeading = { __html: headingHTML(0, FIRST_FLAVOUR) };
const firstCaption = { __html: STEPS[0].caption };

/** Pinned section. The 3D bar is drawn by the WebGL layer into #inBar's box. */
export function Inside() {
  const { step, stageRef } = useHome();
  return (
    <>
      <section className="inside" id="inside" aria-label="What's inside">
        <div className="pin">
          <div className="in-dark" id="inDark" />
          <div className="in-frame" id="inFrame">
            <div className="in-num disp" id="inNum" aria-hidden="true" dangerouslySetInnerHTML={firstNumber} />
            <div className="in-bar" id="inBar" />
          </div>
        </div>
      </section>
      <div className="in-front" id="inFront">
        <div className="in-frame" id="inFrame2">
          <h2 className="in-head disp" id="inHead" dangerouslySetInnerHTML={firstHeading} />
          <div className="in-icons" id="inIcons">
            {ICONS.map(({ label, icon }, i) => (
              <button key={label} type="button" aria-label={label} className={i === step ? "on" : undefined} onClick={() => stageRef.current?.scrollToStep(i)}>
                <svg viewBox="0 0 24 24">{icon}</svg>
              </button>
            ))}
          </div>
          <p className="in-cap mono" id="inCap" dangerouslySetInnerHTML={firstCaption} />
        </div>
        <div className="storm" id="storm" />
      </div>
    </>
  );
}
