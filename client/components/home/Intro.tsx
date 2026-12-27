"use client";

import { BrandMark } from "@/components/layout/BrandMark";
import { useShop } from "@/components/layout/ShopProvider";
import { site } from "@/config/site";
import { INTRO_VIDEO } from "@/lib/bars/data";
import { useHome } from "./HomeContext";

export function Intro() {
  const { entered } = useShop(), { skipIntro } = useHome();
  return (
    <div id="intro" className={entered ? "gone" : undefined}>
      <video id="introVid" muted playsInline preload="auto" src={INTRO_VIDEO} aria-hidden="true" tabIndex={-1} />
      <div className="logo-stamp" aria-hidden="true">
        <BrandMark />
        <span>{site.name.toUpperCase()}</span>
      </div>
      <button id="skip" type="button" onClick={skipIntro}>Skip intro</button>
    </div>
  );
}
