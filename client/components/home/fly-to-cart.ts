import { prefersReducedMotion } from "@/lib/bars/motion";

/** A copy of each bar image arcs up into the basket, shrinking as it goes. */
export function flyToCart(basket: HTMLElement | null, sources: (HTMLElement | null)[], onLand: () => void) {
  const list = sources.filter((el): el is HTMLElement => el !== null && el.getBoundingClientRect().width > 0);
  if (!basket || prefersReducedMotion() || !list.length) { onLand(); return; }
  const box = basket.getBoundingClientRect(), tx = box.left + box.width / 2, ty = box.top + box.height / 2;
  list.forEach((source, n) => {
    const r = source.getBoundingClientRect(), css = getComputedStyle(source);
    const copy = document.createElement(source instanceof HTMLCanvasElement ? "canvas" : "i");
    if (copy instanceof HTMLCanvasElement && source instanceof HTMLCanvasElement) { // a 3D product: copy its picture
      copy.width = source.width;
      copy.height = source.height;
      if (source.width) copy.getContext("2d")?.drawImage(source, 0, 0);
    } else copy.className = "spr";
    Object.assign(copy.style, {
      position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: "70", pointerEvents: "none",
      backgroundSize: css.backgroundSize, backgroundPosition: css.backgroundPosition, filter: "drop-shadow(0 10px 14px rgba(0,0,0,.25))",
    });
    document.body.appendChild(copy);
    const dx = tx - (r.left + r.width / 2), dy = ty - (r.top + r.height / 2);
    const k = Math.min(0.2, 30 / r.height), lift = Math.min(160, Math.abs(dy) * 0.35 + 60);
    const flight = copy.animate([
      { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
      { transform: `translate(${dx * 0.4}px,${dy * 0.4 - lift}px) scale(${0.45 + k}) rotate(-10deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px,${dy}px) scale(${k}) rotate(-18deg)`, opacity: 0.15 },
    ], { duration: 900, delay: n * 120, easing: "cubic-bezier(.5,0,.2,1)", fill: "both" });
    flight.onfinish = () => {
      copy.remove();
      basket.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], { duration: 320, easing: "cubic-bezier(.22,1,.36,1)" });
      if (n === list.length - 1) onLand();
    };
  });
}
