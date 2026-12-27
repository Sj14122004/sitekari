import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { loading } from "@/lib/loading";
import { fontFamily, prepareArt } from "./art";
import { BarKit, type Bar, type BarState } from "./bar3d";
import { BIT_BOXES, FIRST_FLAVOUR, FLAVOURS, spriteStyle, STEPS, type Box } from "./data";
import {
  clamp, D2R, easeGlide, easeInOut, easeLand, easeSine, hasFinePointer, lerp, mod, prefersReducedMotion,
  STEP_ANGLES, STEP_SPAN, STORM_AT, T, type Ease,
} from "./motion";
import { countText, fadeSwap, headingHTML, swapText } from "./text";

/*
 * Everything that moves with time or scroll: the hero arc, the one 3D bar that travels
 * (hero centre, then section 2, then the storm, then its own card in the shop), the colour
 * reveal, smooth wheel scrolling and the intro. React renders the page and owns the cart,
 * the 3 pack and the buttons; it talks to this stage through the methods below.
 */

export interface StageEvents {
  /** The intro is over and the page is unlocked. */
  onEnter: () => void;
  onFlavour: (flavour: number) => void;
  onStep: (step: number) => void;
}
export interface Stage {
  next: () => void;
  setAutoplay: (on: boolean) => void;
  scrollToStep: (step: number) => void;
  setTilt: (card: number, x: number, y: number) => void;
  poke: () => void;
  skipIntro: () => void;
  dispose: () => void;
}

// design units on the 1440×900 frame, offset from the arc centre
const SLOTS = [
  { dx: 0, dy: 0, h: 430, rz: 0, ry: 0 },
  { dx: 245, dy: 24, h: 330, rz: 4, ry: 16 },
  { dx: 452, dy: 44, h: 312, rz: 8, ry: 26 },
  { dx: 660, dy: 80, h: 296, rz: 12, ry: 34 },
  { dx: 860, dy: 118, h: 280, rz: 15, ry: 40 },
] as const;
const BITS = [
  { x: 0.12, y: 0.20, s: 120, r: -18, f: 0 }, { x: 0.86, y: 0.18, s: 96, r: 22, f: 2 },
  { x: 0.07, y: 0.74, s: 84, r: 12, f: 3 }, { x: 0.655, y: 0.15, s: 78, r: -10, f: 4 }, { x: 0.205, y: 0.885, s: 70, r: 30, f: 1 },
] as const;
const POKE = [[0, 1, 1], [0.3, 1.06, 0.93], [0.6, 0.97, 1.04], [1, 1, 1]] as const;
const POOL_SIZE = 11;
const STORM_SIZE = 20;
const PHONE = 820;

const paint = (el: HTMLElement, box: Box, pad = 0) => Object.assign(el.style, spriteStyle(box, pad));

function blend(A: BarState, B: BarState, t: number): BarState {
  const of = (key: keyof BarState, fallback: number) => lerp(A[key] ?? fallback, B[key] ?? fallback, t);
  return { x: of("x", 0), y: of("y", 0), h: of("h", 0), rz: of("rz", 0), ry: of("ry", 0), rx: of("rx", 0), z: of("z", 0), op: of("op", 1), shadow: of("shadow", 1) };
}
function boxState(el: Element): BarState {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height };
}

export function createStage(root: HTMLElement, playIntro: boolean, events: StageEvents): Stage {
  const $ = <E extends HTMLElement = HTMLElement>(id: string) => {
    const el = root.querySelector<E>(`#${id}`);
    if (!el) throw new Error(`Missing #${id}`);
    return el;
  };
  const canvas = $<HTMLCanvasElement>("gl"), hero = $("flavors"), arc = $("arc"), reveal = $("reveal"), title = $("title"), count = $("count");
  const inside = $("inside"), inFront = $("inFront"), inBar = $("inBar"), inDark = $("inDark"), storm = $("storm");
  const inFrame = $("inFrame"), inFrame2 = $("inFrame2"), inHead = $("inHead"), inNum = $("inNum"), inCap = $("inCap");
  const shop = $("shop"), cards = $("cards"), bits = $("bits"), intro = $("intro"), video = $<HTMLVideoElement>("introVid");

  const reduce = prefersReducedMotion();
  const abort = new AbortController(), { signal } = abort;
  const timers = new Set<number>();
  const later = (run: () => void, ms: number) => {
    const id = window.setTimeout(() => { timers.delete(id); run(); }, ms);
    timers.add(id);
    return id;
  };
  const cancel = (id: number) => { window.clearTimeout(id); timers.delete(id); };

  /* ---------- WebGL ---------- */
  let renderer: THREE.WebGLRenderer | null = null;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { renderer = null; }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 10000);
  const kit = new BarKit(scene);
  const traveller = renderer ? kit.make() : null;
  const pool: Bar[] = renderer ? Array.from({ length: POOL_SIZE }, () => kit.make()) : [];
  let texturesReady = false;

  /* ---------- hero arc ---------- */
  let pos: number = FIRST_FLAVOUR, target: number = FIRST_FLAVOUR;
  let tween: { from: number; to: number; start: number; dur: number; ease?: Ease } | null = null;
  let VW = innerWidth, VH = innerHeight;
  let geo = { u: 1, sx: 1, cx: 0, cy: 0 };
  let entered = false, autoplay = !reduce, lastInteract = 0;

  function measure() {
    VW = innerWidth; VH = innerHeight;
    const vh = hero.clientHeight, mobile = VW < PHONE;
    const u = mobile ? Math.min(VW / 560, vh / 980) : Math.min(VW / 1440, vh / 900);
    geo = { u, sx: mobile ? 1.02 : 1, cx: VW / 2, cy: mobile ? vh * 0.40 : vh / 2 - 78 * u };
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 1.5));
    renderer.setSize(VW, VH, false);
    canvas.style.height = `${VH}px`;
    const D = clamp(1500 * Math.min(VW / 1440, VH / 900), 1000, 2200);
    camera.aspect = VW / VH;
    camera.fov = (2 * Math.atan(VH / 2 / D)) / D2R;
    camera.position.set(0, 0, D);
    camera.near = 10;
    camera.far = D * 4;
    camera.updateProjectionMatrix();
  }
  function slotAt(k: number) {
    const a = Math.min(Math.abs(k), 4), i = Math.min(Math.floor(a), 3), t = a - i, s = Math.sign(k) || 1;
    const A = SLOTS[i], B = SLOTS[i + 1], at = (key: keyof (typeof SLOTS)[number]) => A[key] + (B[key] - A[key]) * t;
    return { dx: s * at("dx"), dy: at("dy"), h: at("h"), rz: s * at("rz"), ry: s * at("ry"), a };
  }
  function heroState(j: number, now: number, top: number): BarState & { op: number } {
    const s = slotAt(j - pos), { u } = geo;
    const bob = reduce ? 0 : Math.sin((now / 4600) * Math.PI * 2 + j * 1.37);
    return {
      x: geo.cx + s.dx * u * geo.sx, y: top + geo.cy + s.dy * u - (bob * 0.5 + 0.5) * 9 * u, h: s.h * u,
      rz: s.rz + bob * 0.4, ry: s.ry, z: -s.a * 34 * u,
      op: s.a <= 3.3 ? 1 : Math.max(0, 1 - (s.a - 3.3) / 0.6),
    };
  }

  /* colour change: a soft-edged circle of the new flavour colour grows out from behind the centre bar */
  let circle: { colour: string; cx: number; cy: number; R: number; start: number } | null = null, revealTimer = 0;
  const setColour = (colour: string) => document.documentElement.style.setProperty("--flav", colour);
  const setMask = (mask: string) => { reveal.style.setProperty("-webkit-mask-image", mask); reveal.style.maskImage = mask; };
  function drawReveal(e: number) {
    if (!circle) return;
    const r = circle.R * e, feather = Math.max(60, r * 0.35);
    setMask(`radial-gradient(circle at ${circle.cx}px ${circle.cy}px, #000 ${Math.max(0, r - feather)}px, transparent ${r}px)`);
  }
  function finishReveal() {
    if (!circle) return;
    setColour(circle.colour);
    reveal.style.setProperty("--rv", "transparent");
    setMask("none");
    circle = null;
  }
  function revealTo(colour: string) {
    finishReveal();
    const { cx, cy } = geo, w = hero.clientWidth, h = hero.clientHeight;
    circle = { colour, cx, cy, R: Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.45, start: performance.now() };
    reveal.style.setProperty("--rv", colour);
    drawReveal(0);
  }
  function stepReveal(now: number) {
    if (!circle) return;
    const t = clamp((now - circle.start) / T.reveal);
    drawReveal(easeGlide(t));
    if (t >= 1) finishReveal();
  }

  /* the title never runs into the counter: long names shrink to fit 760u */
  const ruler = document.createElement("canvas").getContext("2d");
  const displayFont = `400 100px ${fontFamily("archivo")}`;
  function fitTitle(name: string) {
    if (!ruler) return;
    ruler.font = displayFont;
    if (innerWidth < PHONE) { // phones: the longest word must fit the screen width
      const widest = Math.max(...name.toUpperCase().split(" ").map((word) => ruler.measureText(word).width));
      title.style.fontSize = `${Math.min(clamp(innerWidth * 0.125, 40, 64), ((innerWidth - 36) * 100) / widest)}px`;
      return;
    }
    const w = ruler.measureText(name.toUpperCase()).width, u = Math.min(innerWidth / 1440, hero.clientHeight / 900);
    title.style.fontSize = `${Math.min(96 * u, (760 * u * 100) / w)}px`;
  }

  const flavourNow = () => mod(target, 5);
  function changeFlavour(f: number, dir: number, dur: number, quiet: boolean) {
    const { name, colour } = FLAVOURS[f], still = quiet || reduce, at = dur * T.revealAt;
    later(() => fitTitle(name), still ? 0 : at);
    cancel(revealTimer);
    if (still) {
      setColour(colour);
      swapText(title, name.toUpperCase(), dir, true);
      count.textContent = countText(f);
    } else {
      revealTimer = later(() => {
        revealTo(colour);
        swapText(title, name.toUpperCase(), dir);
        fadeSwap(count, countText(f), T.countOut, T.countGap, T.countIn);
      }, at);
    }
    if (step === 3) fadeSwap(inHead, headingHTML(3, f), T.textOut, 0, T.textIn);
    events.onFlavour(f);
  }
  function goTo(to: number, dur?: number, quiet = false) {
    const from = pos, steps = Math.abs(to - from);
    const ms = dur ?? (reduce ? 0 : T.slide + Math.max(0, Math.round(steps) - 1) * T.slideExtra);
    const before = mod(Math.round(target), 5), f = mod(to, 5);
    target = to;
    if (f !== before || quiet) changeFlavour(f, to > from ? 1 : -1, ms, quiet);
    if (!ms) { pos = to; tween = null; return; }
    tween = { from, to, start: performance.now(), dur: ms };
    lastInteract = performance.now();
  }

  /* drag the arc (mouse or touch): the bars follow, then glide to the nearest one; a tap on a bar selects it */
  const ray = new THREE.Raycaster();
  function barAt(e: PointerEvent): Bar | null {
    if (!renderer) return null;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)), camera);
    const meshes = [...pool, ...(traveller ? [traveller] : [])].filter((b) => b.group.visible && b.slot !== null).flatMap((b) => [b.front, b.back]);
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? (hit.object.userData.bar as Bar) : null;
  }
  let drag: { id: number; x0: number; pos0: number; moved: boolean; lx: number; lt: number; v: number } | null = null;
  arc.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    drag = { id: e.pointerId, x0: e.clientX, pos0: pos, moved: false, lx: e.clientX, lt: performance.now(), v: 0 };
  }, { signal });
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" && !drag && e.target === arc) arc.style.cursor = barAt(e) ? "pointer" : "grab";
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.abs(e.clientX - drag.x0) > 6) {
      drag.moved = true; tween = null; drag.pos0 = pos; drag.x0 = e.clientX;
      try { arc.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ }
      document.body.classList.add("dragging");
    }
    if (!drag.moved) return;
    const slotPx = 245 * geo.u * geo.sx, now = performance.now();
    pos = drag.pos0 - (e.clientX - drag.x0) / slotPx;
    drag.v = lerp(drag.v, -(e.clientX - drag.lx) / slotPx / Math.max(1, now - drag.lt), 0.4);
    drag.lx = e.clientX; drag.lt = now; lastInteract = now;
  }, { signal });
  function endDrag(e: PointerEvent, cancelled: boolean) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    document.body.classList.remove("dragging");
    if (!d.moved) {
      const bar = cancelled ? null : barAt(e);
      const away = bar && bar.slot !== null ? Math.round(bar.slot - target) : 0;
      if (away) goTo(target + away);
      return;
    }
    if (cancelled && Math.abs(pos - Math.round(pos)) < 0.02) return;
    // a flick carries on: project the release speed about 220 ms ahead, then glide to that bar
    const to = Math.round(pos + clamp(d.v * 220, -2, 2));
    goTo(to, reduce ? 0 : Math.max(380, T.slide * Math.min(1, Math.abs(to - pos) + 0.35)));
  }
  addEventListener("pointerup", (e) => endDrag(e, false), { signal });
  addEventListener("pointercancel", (e) => endDrag(e, true), { signal });
  addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement || hero.getBoundingClientRect().bottom < innerHeight * 0.5) return;
    if (e.key === "ArrowRight") goTo(target + 1);
    if (e.key === "ArrowLeft") goTo(target - 1);
  }, { signal });

  /* floating ingredient bits */
  const bitEls = BITS.map((b) => {
    const el = document.createElement("i");
    el.className = "bit spr";
    paint(el, BIT_BOXES[b.f]);
    return el;
  });
  bits.replaceChildren(...bitEls);
  function placeBits() {
    const vh = hero.clientHeight, phone = innerWidth < PHONE;
    BITS.forEach((b, i) => {
      const s = b.s * geo.u * (phone ? 1.3 : 1), box = BIT_BOXES[b.f];
      Object.assign(bitEls[i].style, {
        width: `${s}px`, height: `${(s * box[3]) / box[2]}px`, left: `${b.x * innerWidth - s / 2}px`, top: `${b.y * vh - s / 2}px`,
        transform: `rotate(${b.r}deg)`, display: phone && (i === 1 || i === 3 || i === 4) ? "none" : "",
      });
    });
  }
  function driftBits() {
    bitEls.forEach((el, i) => {
      if (reduce) { el.style.opacity = "0.55"; return; }
      el.animate([{ opacity: 0 }, { opacity: 0.6 }], { duration: 900, delay: 300 + i * 90, fill: "forwards" });
      el.animate([
        { translate: "0 0", rotate: "0deg" },
        { translate: `${i % 2 ? 14 : -12}px ${-22 - i * 3}px`, rotate: `${i % 2 ? 10 : -12}deg` },
        { translate: "0 0", rotate: "0deg" },
      ], { duration: 7000 + i * 900, iterations: Infinity, easing: "ease-in-out", composite: "add" });
    });
  }

  /* ---------- section 2: pinned, the bar flips 180° per step ---------- */
  let step = -1, stepTimer = 0, spin = { from: 0, to: 0, start: 0, dur: 0 };
  function fitInside() {
    const k = innerWidth < PHONE ? Math.min(innerWidth / 390, innerHeight / 780) : Math.min(innerWidth / 1440, innerHeight / 900);
    inFrame.style.setProperty("--k", String(k));
    inFrame2.style.setProperty("--k", String(k));
  }
  function spinNow(now: number) {
    if (!spin.dur) return spin.to;
    return lerp(spin.from, spin.to, easeSine(clamp((now - spin.start) / spin.dur)));
  }
  function setStep(i: number, instant = false) {
    if (i === step) return;
    const now = performance.now(), from = spinNow(now), to = STEP_ANGLES[i];
    step = i;
    const dur = instant || reduce ? 0 : T.halfTurn * clamp(Math.abs(to - from) / 180, 0.4, 2);
    spin = { from, to, start: now, dur };
    cancel(stepTimer);
    if (!dur) {
      inHead.innerHTML = headingHTML(i, flavourNow());
      inNum.textContent = countText(i);
      inCap.innerHTML = STEPS[i].caption;
    } else {
      stepTimer = later(() => {
        fadeSwap(inHead, headingHTML(i, flavourNow()), T.textOut, 40, T.textIn);
        fadeSwap(inNum, countText(i), T.textOut, 40, T.textIn);
        fadeSwap(inCap, STEPS[i].caption, T.textOut, 40, T.textIn);
      }, Math.min(dur, T.halfTurn) * T.textOutAt);
    }
    events.onStep(i);
  }

  /* flavour storm between section 2 and the shop */
  const pieces = Array.from({ length: STORM_SIZE }, (_, i) => {
    const el = document.createElement("i");
    el.className = "spr";
    let s = i * 7919 + 17;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    return { el, a: r() * Math.PI * 2, ph: i / STORM_SIZE + r() * 0.03, spin: (r() - 0.5) * 720, size: 0.7 + r() * 0.7, own: r() < 0.7, alt: Math.floor(r() * 5) };
  });
  storm.replaceChildren(...pieces.map((p) => p.el));
  let stormFlavour = -1;
  function drawStorm(q: number) {
    const f = flavourNow();
    if (f !== stormFlavour) {
      stormFlavour = f;
      for (const p of pieces) paint(p.el, BIT_BOXES[p.own ? FLAVOURS[f].bit : p.alt]);
    }
    const vw = innerWidth, vh = innerHeight, R = Math.hypot(vw, vh) * 0.55, base = Math.min(vw, vh) * 0.085;
    const fade = clamp(q * 5) * clamp((1 - q) * 6);
    for (const p of pieces) {
      // one outward wave: each piece starts at its own moment and flies out once
      const s = clamp((q - p.ph * 0.45) / 0.55);
      if (reduce || q <= 0 || q >= 1 || s <= 0 || s >= 1) { p.el.style.opacity = "0"; continue; }
      const rad = (0.06 + Math.pow(s, 1.5) * 0.95) * R, sc = (0.2 + s * 1.7) * p.size;
      const x = vw / 2 + Math.cos(p.a) * rad, y = vh / 2 + Math.sin(p.a) * rad * 0.8;
      Object.assign(p.el.style, {
        width: `${base}px`, height: `${base}px`,
        transform: `translate(${x - base / 2}px,${y - base / 2}px) scale(${sc}) rotate(${p.spin * s}deg)`,
        opacity: String(Math.sin(s * Math.PI) * fade),
      });
    }
  }

  /* ---------- shop cards ---------- */
  const tilt = FLAVOURS.map(() => ({ x: 0, y: 0 }));
  let pokeAt = -1e9, cardsAimed = false;
  function pokeScale(now: number): [number, number] {
    const t = (now - pokeAt) / 500;
    if (t < 0 || t > 1) return [1, 1];
    for (let n = 1; n < POKE.length; n++) {
      if (t > POKE[n][0]) continue;
      const a = POKE[n - 1], b = POKE[n], s = (t - a[0]) / (b[0] - a[0]);
      return [lerp(a[1], b[1], s), lerp(a[2], b[2], s)];
    }
    return [1, 1];
  }

  /* ---------- smooth wheel scrolling: the page glides to the wheel target instead of jumping per notch ---------- */
  let scrollTarget = 0, scrollNow = 0, gliding = false;
  if (!reduce && hasFinePointer()) {
    addEventListener("wheel", (e) => {
      if (e.ctrlKey || document.body.classList.contains("locked")) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // let sideways scrollers work
      e.preventDefault();
      if (!gliding) scrollTarget = scrollNow = scrollY;
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1;
      scrollTarget = clamp(scrollTarget + e.deltaY * unit, 0, document.documentElement.scrollHeight - innerHeight);
      gliding = true;
    }, { passive: false, signal });
    // any other scroll source (keys, scrollbar, anchors) takes over
    for (const type of ["keydown", "pointerdown"]) addEventListener(type, () => { gliding = false; }, { capture: true, signal });
  }
  function stepSmoothScroll(dt: number) {
    if (!gliding) return;
    scrollNow += (scrollTarget - scrollNow) * (1 - Math.exp(-dt / 120));
    if (Math.abs(scrollTarget - scrollNow) < 0.5) { scrollNow = scrollTarget; gliding = false; }
    scrollTo(0, scrollNow);
  }

  /* ---------- frame loop ---------- */
  let raf = 0, last = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(64, now - (last || now));
    last = now;
    stepSmoothScroll(dt);
    stepReveal(now);
    if (tween) {
      const t = clamp((now - tween.start) / tween.dur);
      pos = lerp(tween.from, tween.to, (tween.ease ?? easeGlide)(t));
      if (t >= 1) tween = null;
    }
    const heroBox = hero.getBoundingClientRect();
    if (autoplay && entered && !tween && !drag && !document.hidden && heroBox.bottom > innerHeight * 0.6 && now - lastInteract > T.autoplay) goTo(target + 1);

    // section 2 scroll state
    const box = inside.getBoundingClientRect(), vh = innerHeight;
    const p = clamp(-box.top / (inside.offsetHeight - vh));
    setStep(Math.min(3, Math.floor(Math.min(p, STORM_AT - 0.001) / STEP_SPAN)));
    const q = clamp((p - STORM_AT) / (1 - STORM_AT));
    const inView = box.top < vh && box.bottom > 0;
    inFront.classList.toggle("vis", inView);
    if (inView) {
      // the fixed front layer behaves like the sticky pin
      const pinY = box.top > 0 ? box.top : box.bottom < vh ? box.bottom - vh : 0;
      const fade = String(1 - clamp(q * 4));
      inFront.style.transform = `translateY(${pinY}px)`;
      inFrame2.style.opacity = fade;
      inNum.style.opacity = fade;
      inDark.style.opacity = String(clamp(q * 3.5) * 0.42);
      drawStorm(q);
    }
    if (!renderer || !traveller || !texturesReady) return;

    // hero arc: every bar except the travelling one
    const jT = Math.round(target), p1 = clamp(1 - box.top / vh), base = Math.floor(pos);
    for (const b of pool) { b.group.visible = b.shadow.visible = false; b.slot = null; }
    if (heroBox.bottom > -40) {
      for (let j = base - 5; j <= base + 5; j++) {
        if (j === jT) continue;
        const b = pool[mod(j, POOL_SIZE)];
        kit.setFlavour(b, mod(j, 5));
        b.slot = j;
        const S = heroState(j, now, heroBox.top);
        S.op *= 1 - clamp(p1 * 1.6);
        kit.place(b, S, VW, VH);
      }
    }
    // the traveller
    const f = mod(jT, 5);
    kit.setFlavour(traveller, f);
    traveller.slot = jT;
    const B = boxState(inBar);
    B.y += reduce ? 0 : Math.sin((now / 2600) * Math.PI * 2) * 6;
    B.rz = 14;
    B.ry = spinNow(now) + (reduce ? 0 : q * 720);
    const p3 = clamp((vh - shop.getBoundingClientRect().top) / (vh * 0.7));
    let S: BarState = heroState(jT, now, heroBox.top);
    if (p1 > 0) S = blend(S, B, easeInOut(p1));
    if (p3 > 0) {
      const card = cards.children[f] as HTMLElement, slot = card.querySelector(".pk");
      if (slot) {
        const C = boxState(slot), lean = tilt[f];
        C.rz = 0;
        C.ry = Math.round(B.ry / 360) * 360 + lean.x * 14;
        C.rx = -lean.y * 14;
        C.z = 30;
        C.shadow = 0.7;
        if (!cardsAimed && innerWidth < PHONE) {
          cardsAimed = true;
          cards.scrollTo({ left: card.offsetLeft - (cards.clientWidth - card.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
        }
        S = blend(B, C, easeInOut(p3));
      }
    } else cardsAimed = false;
    [S.sx, S.sy] = pokeScale(now);
    kit.place(traveller, S, VW, VH);
    renderer.render(scene, camera);
  }

  /* ---------- layout and lights ---------- */
  function layout() {
    measure();
    placeBits();
    fitInside();
    fitTitle(FLAVOURS[flavourNow()].name);
  }
  addEventListener("resize", layout, { signal });
  if (renderer) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(-0.6, 0.9, 1.4);
    scene.add(key);
  }
  const opening = prepareArt()
    .then((art) => (renderer && !signal.aborted ? kit.loadTextures(art) : undefined))
    .then(() => {
      if (!renderer || signal.aborted) return;
      texturesReady = true;
      document.body.classList.add("gl");
    })
    .catch((error) => console.error("The packet art failed to load", error));
  void loading.track(opening);

  /* ---------- intro, then the hero entrance ---------- */
  function enterHero() {
    if (entered || signal.aborted) return;
    entered = true;
    document.body.classList.remove("locked");
    events.onEnter();
    lastInteract = performance.now() + T.enterBars;
    if (reduce) { goTo(FIRST_FLAVOUR, 0, true); driftBits(); return; }
    $("rings").animate(
      [{ opacity: 0, transform: "translate(-50%,-50%) scale(.85)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)" }],
      { duration: T.enterRings, easing: "ease-out" },
    );
    ["play", "count", "auto"].forEach((id, i) => $(id).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 500 + i * 120, fill: "backwards" }));
    pos = -2.6;
    target = FIRST_FLAVOUR;
    tween = { from: -2.6, to: FIRST_FLAVOUR, start: performance.now(), dur: T.enterBars, ease: easeLand };
    driftBits();
  }
  function showLogo() {
    if (entered || signal.aborted || intro.classList.contains("logo")) return;
    video.pause();
    intro.classList.add("logo");
    intro.querySelector(".logo-stamp")?.animate(
      [{ opacity: 0, transform: "scale(.72)" }, { opacity: 1, transform: "scale(1.04)", offset: 0.7 }, { opacity: 1, transform: "scale(1)" }],
      { duration: T.logoPop, easing: "ease-out", fill: "forwards" },
    );
    later(enterHero, T.logoPop + T.logoHold);
  }

  layout();
  document.fonts.load(displayFont).then(() => { if (!signal.aborted) fitTitle(FLAVOURS[flavourNow()].name); }).catch(() => {});
  setColour(FLAVOURS[FIRST_FLAVOUR].colour);
  setStep(0, true);
  raf = requestAnimationFrame(frame);

  // the entrance starts when the loading screen lifts
  void loading.gone().then(() => {
    if (signal.aborted) return;
    if (reduce || !playIntro) enterHero();
    else {
      let started = false;
      const start = () => {
        if (started) return;
        started = true;
        video.currentTime = T.introStart;
        video.play().catch(showLogo);
      };
      // this runs after three.js has loaded, so the clip may already be ready
      if (video.readyState >= 3) start(); else video.addEventListener("canplay", start, { once: true, signal });
      video.addEventListener("timeupdate", () => { if (video.currentTime >= T.introEnd) showLogo(); }, { signal });
      video.addEventListener("ended", showLogo, { signal });
      video.addEventListener("error", showLogo, { signal });
      later(() => { if (!started) showLogo(); }, 3500);
      later(enterHero, 9000);
    }
  });

  return {
    next: () => goTo(target + 1),
    setAutoplay: (on) => { autoplay = on; lastInteract = performance.now(); },
    scrollToStep: (i) => scrollTo({ top: inside.offsetTop + (inside.offsetHeight - innerHeight) * (i + 0.5) * STEP_SPAN, behavior: reduce ? "auto" : "smooth" }),
    setTilt: (card, x, y) => { tilt[card] = { x, y }; },
    poke: () => { pokeAt = performance.now(); },
    skipIntro: enterHero,
    dispose: () => {
      abort.abort();
      cancelAnimationFrame(raf);
      timers.forEach((id) => window.clearTimeout(id));
      document.body.classList.remove("gl", "dragging", "locked");
      kit.dispose();
      scene.environment?.dispose();
      renderer?.dispose();
    },
  };
}
