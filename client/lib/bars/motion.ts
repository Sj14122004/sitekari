/** Motion timing in milliseconds (intro video times are in seconds). */
export const T = {
  slide: 650, slideExtra: 160,
  revealAt: 0.12, reveal: 420,
  countOut: 220, countGap: 60, countIn: 380,
  titleOut: 300, titleIn: 620, letterStagger: 22,
  halfTurn: 720,
  textOutAt: 0.38, textOut: 240, textIn: 460,
  autoplay: 3200,
  introStart: 0.55, introEnd: 4.6, logoHold: 650, logoPop: 380,
  enterBars: 1700, enterNav: 900, enterRings: 1100,
} as const;

/** Section 2: front, back, front, then a full turn to front. */
export const STEP_ANGLES = [0, 180, 360, 720] as const;
/** Section 2 scroll: 4 steps, then the flavour storm. */
export const STEP_SPAN = 0.19;
export const STORM_AT = 0.76;

export const D2R = Math.PI / 180;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mod = (n: number, m: number) => ((n % m) + m) % m;

export type Ease = (t: number) => number;
export const easeInOut: Ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeSine: Ease = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

/** CSS-style cubic-bezier, solved with Newton steps. */
function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let s = t;
    for (let i = 0; i < 8; i++) {
      const x = ((ax * s + bx) * s + cx) * s - t;
      const d = (3 * ax * s + 2 * bx) * s + cx;
      if (Math.abs(x) < 1e-5 || !d) break;
      s -= x / d;
    }
    return ((ay * s + by) * s + cy) * s;
  };
}
/** The arc slide: quick start, long glide to rest. */
export const easeGlide = bezier(0.25, 0.75, 0.2, 1);
/** Soft landing for the entrance. */
export const easeLand = bezier(0.16, 1, 0.3, 1);

const hexParts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mixHex = (a: string, b: string, t: number) => {
  const to = hexParts(b);
  return `rgb(${hexParts(a).map((v, i) => Math.round(v + (to[i] - v) * t)).join(",")})`;
};
export const hexToRgba = (hex: string, alpha: number) => `rgba(${hexParts(hex).join(",")},${alpha})`;

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A mouse or trackpad, not touch. */
export const hasFinePointer = () => window.matchMedia("(hover:hover) and (pointer:fine)").matches;
