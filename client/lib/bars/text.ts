import { FLAVOURS, STEPS } from "./data";
import { prefersReducedMotion, T } from "./motion";

/*
 * Animated text. The strings come only from lib/bars/data.ts, never from a visitor,
 * so building them as HTML is safe.
 */

/** Letters stay grouped per word, so a narrow screen breaks between words, never inside one. */
const lettersHTML = (line: string) =>
  line.split(" ").map((word) =>
    `<span style="display:inline-block;white-space:nowrap">${[...word].map((ch) => `<span class="c">${ch}</span>`).join("")}</span>`,
  ).join(" ");

/** First paint of the title, so the heading is in the page before any script runs. */
export const titleHTML = (text: string) => `<span class="swap"><span class="ln">${lettersHTML(text)}</span></span>`;

export const countText = (index: number) => String(index + 1).padStart(2, "0");

export function headingHTML(step: number, flavour: number) {
  const lines = STEPS[step].heading ?? FLAVOURS[flavour].name.split(" ");
  const long = Math.max(...lines.map((line) => line.length)) > 9;
  return `<span style="font-size:${long ? ".72em" : "1em"}">${lines.map((line) => line.toUpperCase()).join("<br>")}</span>`;
}

/** Letter-by-letter swap used by the hero title. */
export function swapText(el: HTMLElement, text: string, dir = 1, instant = false) {
  let wrap = el.querySelector<HTMLElement>(".swap");
  if (!wrap) {
    wrap = document.createElement("span");
    wrap.className = "swap";
    el.appendChild(wrap);
  }
  const old = [...wrap.querySelectorAll<HTMLElement>(".ln:not(.out)")];
  const fresh = document.createElement("span");
  fresh.className = "ln";
  fresh.innerHTML = lettersHTML(text);
  if (instant || prefersReducedMotion() || !old.length) {
    wrap.replaceChildren(fresh);
    return;
  }
  for (const line of old) {
    line.classList.add("out");
    line.querySelectorAll<HTMLElement>(".c").forEach((c, i) => c.animate(
      [{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${-110 * dir}%)`, opacity: 0 }],
      { duration: T.titleOut, delay: i * T.letterStagger * 0.5, easing: "cubic-bezier(.45,0,.75,.3)", fill: "forwards" },
    ));
    setTimeout(() => line.remove(), T.titleOut + 500);
  }
  wrap.appendChild(fresh);
  fresh.querySelectorAll<HTMLElement>(".c").forEach((c, i) => c.animate(
    [{ transform: `translateY(${110 * dir}%)`, opacity: 0 }, { transform: "translateY(0)", opacity: 1 }],
    { duration: T.titleIn, delay: 120 + i * T.letterStagger, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" },
  ));
}

const fadeTokens = new WeakMap<HTMLElement, number>();
/** Soft crossfade: drift up and fade out, then rise in and fade up. */
export function fadeSwap(el: HTMLElement, html: string, outMs: number, gapMs: number, inMs: number) {
  const token = (fadeTokens.get(el) ?? 0) + 1;
  fadeTokens.set(el, token);
  if (prefersReducedMotion()) {
    el.innerHTML = html;
    return;
  }
  el.animate([{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -10px" }], { duration: outMs, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" });
  setTimeout(() => {
    if (fadeTokens.get(el) !== token) return;
    el.innerHTML = html;
    el.animate([{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], { duration: inMs, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" });
  }, outMs + gapMs);
}
