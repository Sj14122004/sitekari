"use client";

import { createContext, useContext, type RefObject } from "react";
import type { Stage } from "@/lib/bars/stage";

export interface HomeValue {
  /** the flavour in the centre of the hero */
  flavour: number;
  /** the current step of the pinned section */
  step: number;
  /** null until the animation code has loaded */
  stageRef: RefObject<Stage | null>;
  /** leaves the intro, even if the animation code never loaded */
  skipIntro: () => void;
}

export const HomeContext = createContext<HomeValue | null>(null);

export function useHome() {
  const value = useContext(HomeContext);
  if (!value) throw new Error("useHome must be used inside HomePage");
  return value;
}
