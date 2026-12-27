"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Header } from "@/components/layout/Header";
import { useShop } from "@/components/layout/ShopProvider";
import { FIRST_FLAVOUR, SHEET } from "@/lib/bars/data";
import { prefersReducedMotion } from "@/lib/bars/motion";
import { loading } from "@/lib/loading";
import type { Stage } from "@/lib/bars/stage";
import { Hero } from "./Hero";
import { HomeContext } from "./HomeContext";
import { Inside } from "./Inside";
import { Intro } from "./Intro";
import { PackBuilder } from "./PackBuilder";
import { Shop } from "./Shop";

export function HomePage() {
  const { entered, finishIntro } = useShop();
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const playIntro = useRef(!entered);
  const [flavour, setFlavour] = useState<number>(FIRST_FLAVOUR);
  const [step, setStep] = useState(0);

  const openPage = useCallback(() => {
    document.body.classList.remove("locked");
    finishIntro();
  }, [finishIntro]);
  const skipIntro = useCallback(() => {
    if (stageRef.current) stageRef.current.skipIntro();
    else openPage();
  }, [openPage]);

  useEffect(() => {
    let live = true;
    if (playIntro.current && !prefersReducedMotion()) document.body.classList.add("locked"); // no scrolling behind the intro
    const opening = import("@/lib/bars/stage")
      .then(({ createStage }) => {
        if (!live || !rootRef.current) return;
        stageRef.current = createStage(rootRef.current, playIntro.current, {
          onEnter: () => { playIntro.current = false; finishIntro(); },
          onFlavour: setFlavour,
          onStep: setStep,
        });
      })
      .catch((error) => {
        console.error("The animation could not start", error);
        if (live) openPage();
      });
    void loading.track(opening);
    return () => {
      live = false;
      stageRef.current?.dispose();
      stageRef.current = null;
      document.body.classList.remove("locked");
    };
  }, [finishIntro, openPage]);

  const value = useMemo(() => ({ flavour, step, stageRef, skipIntro }), [flavour, step, skipIntro]);
  return (
    <HomeContext.Provider value={value}>
      <link rel="preload" as="image" href={SHEET} crossOrigin="anonymous" />
      <Header />
      <div ref={rootRef} style={{ display: "contents" }}>
        <canvas id="gl" aria-hidden="true" />
        <Intro />
        <main>
          <Hero />
          <Inside />
          <Shop />
          <PackBuilder />
        </main>
      </div>
    </HomeContext.Provider>
  );
}
