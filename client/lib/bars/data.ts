import type { CSSProperties } from "react";

/** x, y, width, height inside the art sheet, in source pixels */
export type Box = readonly [number, number, number, number];

const SHEET_SOURCE =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261116_132032_30242d8c-5062-4d60-8a3d-238f0a2ff788.png";
export const SHEET = `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(SHEET_SOURCE)}&w=2200&q=85`;
export const INTRO_VIDEO =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261116_131908_b6239896-c077-450c-ad91-575153973fcf.mp4";

export const SHEET_W = 2688;
export const SHEET_H = 1520;

export const BAR_BOXES: readonly Box[] = [
  [98, 145, 403, 849], [620, 145, 402, 849], [1137, 145, 402, 849], [1661, 145, 402, 849], [2184, 145, 403, 849],
];
export const BIT_BOXES: readonly Box[] = [
  [650, 1090, 340, 305], [110, 1125, 280, 255], [1175, 1110, 320, 285], [1680, 1085, 380, 305], [2280, 1095, 250, 295],
];

export interface Flavour { name: string; colour: string; bit: number; ingredients: string }
export const FLAVOURS: readonly Flavour[] = [
  { name: "Peanut Cocoa", colour: "#b79474", bit: 1, ingredients: "Peanuts, oats, dates, cocoa, pea protein, sea salt." },
  { name: "Berry Oat", colour: "#ab9ac4", bit: 0, ingredients: "Oats, blueberries, raspberries, dates, pea protein, almonds." },
  { name: "Salted Caramel", colour: "#d1ad6c", bit: 2, ingredients: "Dates, cashews, oats, pea protein, sea salt, vanilla." },
  { name: "Mint Chip", colour: "#94bdb4", bit: 3, ingredients: "Oats, dark chocolate, almonds, pea protein, peppermint oil." },
  { name: "Strawberry", colour: "#d396a7", bit: 4, ingredients: "Oats, strawberries, dates, cashews, pea protein, lemon." },
];
/** Berry Oat is in the centre when the page opens. */
export const FIRST_FLAVOUR = 1;

export interface Step { heading: readonly string[] | null; caption: string }
export const STEPS: readonly Step[] = [
  { heading: ["Real food,", "first"], caption: "Oats, nuts, fruit.<br>Nothing you can’t say." },
  { heading: ["Pressed,", "not baked"], caption: "Real ingredients.<br>Clean energy." },
  { heading: ["Wrapped", "same day"], caption: "Cold-pressed at dawn.<br>Sealed by noon." },
  // step 4 shows the chosen flavour's name
  { heading: null, caption: "12g plant protein.<br>No crash." },
];

/** CSS that shows one box of the art sheet as an element's background. */
export function spriteStyle(box: Box, pad = 0): CSSProperties {
  const x = box[0] - pad, y = box[1] - pad, w = box[2] + pad * 2, h = box[3] + pad * 2;
  return {
    backgroundSize: `${(SHEET_W / w) * 100}% ${(SHEET_H / h) * 100}%`,
    backgroundPosition: `${(x / (SHEET_W - w)) * 100}% ${(y / (SHEET_H - h)) * 100}%`,
  };
}
