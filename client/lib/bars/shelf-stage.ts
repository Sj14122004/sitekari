import type * as THREE from "three";
import { BAR_H } from "./bar3d";
import { loading } from "@/lib/loading";
import { createStudio, floorShadow, ModelShelf } from "./models";
import { clamp, prefersReducedMotion } from "./motion";

export interface ShelfItem {
  /** Leans the product towards the pointer: -0.5 to 0.5 each way, 0 when it leaves. */
  tilt: (x: number, y: number) => void;
  /** One quick full turn. */
  spin: () => void;
  remove: () => void;
}
interface View {
  canvas: HTMLCanvasElement; x: CanvasRenderingContext2D; model: THREE.Group; seen: boolean; dirty: boolean;
  tx: number; ty: number; rx: number; ry: number; extra: number; extraTo: number; drop: number; speed: number;
}

/** One WebGL renderer draws every product card, then copies each picture to that card's own canvas. */
async function openShelf() {
  const reduce = prefersReducedMotion(), studio = createStudio(), { renderer, scene, camera } = studio;
  let shelf: ModelShelf;
  try { shelf = await ModelShelf.open(); } catch (error) { studio.dispose(); throw error; }
  const shadow = floorShadow(), views = new Map<Element, View>();
  shadow.position.y = -BAR_H * 0.505;
  scene.add(shadow);
  let frame = 0, last = 0, round = 0, width = 0, height = 0;

  function paint(view: View) {
    const { canvas } = view, ratio = Math.min(devicePixelRatio, 1.5), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (width !== w || height !== h) {
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keeps the widest product and a standing bar inside the picture
      camera.position.set(0, 0.25, Math.max(2.7, 2.35 / camera.aspect) / (2 * Math.tan((15 * Math.PI) / 180)));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      width = w; height = h;
    }
    const drop = loading.covered() ? 0 : view.drop;
    view.model.position.y = drop * 3;
    view.model.rotation.set(view.rx, view.ry + view.extra, 0);
    shadow.material.opacity = clamp(1 - drop * 1.5);
    scene.add(view.model);
    renderer.render(scene, camera);
    scene.remove(view.model);
    view.x.clearRect(0, 0, w, h);
    view.x.drawImage(renderer.domElement, 0, 0);
  }
  function draw(now: number) {
    frame = 0;
    const dt = Math.min(0.04, (now - last) / 1000), ease = (rate: number) => (reduce ? 1 : 1 - Math.exp(-rate * dt));
    last = now;
    let moving = false, n = 0;
    round++;
    for (const view of views.values()) {
      if (!view.seen) continue;
      n++;
      const box = view.canvas.getBoundingClientRect(), place = (box.top + box.height / 2) / innerHeight - 0.5;
      const ry = view.tx * 1.3 + (reduce ? -0.3 : place * -1.5 - 0.15), rx = view.ty * 0.5; // turns as the page scrolls
      const before = view.rx + view.ry + view.extra + view.drop;
      view.rx += (rx - view.rx) * ease(8);
      view.ry += (ry - view.ry) * ease(8);
      view.extra += (view.extraTo - view.extra) * ease(4.5);
      if (reduce) view.drop = 0;
      else if (!loading.covered()) { view.speed += (-95 * view.drop - 11 * view.speed) * dt; view.drop += view.speed * dt; }
      const changed = Math.abs(view.rx + view.ry + view.extra + view.drop - before) > 0.0004 || Math.abs(view.speed) > 0.01;
      if (changed || view.dirty) {
        moving = view.dirty = true;
        // cards take turns while the page scrolls; the one under the pointer is drawn every time
        if (view.tx || (n + round) % 2 === 0) { paint(view); view.dirty = false; }
      }
    }
    if (moving) wake();
  }
  function wake() { if (!frame) frame = requestAnimationFrame(draw); }
  const start = () => { if (!frame) last = performance.now(); wake(); };
  const redraw = () => { for (const view of views.values()) view.dirty = true; start(); };
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) { const view = views.get(target); if (view) { view.seen = isIntersecting; view.dirty = true; } }
    start();
  }, { rootMargin: "80px" });
  if (loading.covered()) void loading.gone().then(redraw);
  addEventListener("scroll", start, { passive: true });
  addEventListener("resize", redraw);

  return {
    add(canvas: HTMLCanvasElement, id: string, order: number): ShelfItem {
      const x = canvas.getContext("2d");
      if (!x) throw new Error("2D canvas is not available");
      const view: View = { canvas, x, model: shelf.get(id), seen: false, dirty: true, tx: 0, ty: 0, rx: 0, ry: -1.2, extra: 0, extraTo: 0, drop: reduce ? 0 : 0.8 + (order % 4) * 0.25, speed: 0 };
      views.set(canvas, view);
      seen.observe(canvas);
      return {
        tilt(tx, ty) { if (reduce) return; view.tx = tx; view.ty = ty; start(); },
        spin() { if (reduce) return; view.extraTo += Math.PI * 2; start(); },
        remove() { seen.unobserve(canvas); views.delete(canvas); },
      };
    },
    empty: () => views.size === 0,
    dispose() {
      cancelAnimationFrame(frame);
      seen.disconnect();
      removeEventListener("scroll", start);
      removeEventListener("resize", redraw);
      shadow.geometry.dispose(); shadow.material.dispose();
      shelf.release(); studio.dispose();
    },
  };
}

let shared: ReturnType<typeof openShelf> | null = null;
/** Shows a product on a canvas. The renderer is shared and closes shortly after the last product leaves. */
export async function showProduct(canvas: HTMLCanvasElement, id: string, order: number): Promise<ShelfItem> {
  const opening = (shared ??= openShelf().catch((error) => { shared = null; throw error; }));
  const stage = await opening, item = stage.add(canvas, id, order);
  return {
    ...item,
    remove() {
      item.remove();
      setTimeout(() => { if (stage.empty() && shared === opening) { shared = null; stage.dispose(); } }, 1500);
    },
  };
}
