import type * as THREE from "three";
import { BAR_H } from "./bar3d";
import { loading } from "@/lib/loading";
import { createStudio, floorShadow, ModelShelf } from "./models";
import { clamp, D2R, prefersReducedMotion } from "./motion";
import type { Packet } from "./ring-packets";

export interface RingStage {
  setPackets: (packets: Packet[]) => void;
  /** Turns an item's product to the front and holds it there; null lets the ring drift again. */
  focus: (item: string | null) => void;
  /** Turns the front product around. */
  flip: () => void;
  dispose: () => void;
}
interface Events { onFront: (flavour: number) => void; onLand: (flavour: number) => void }
interface Body extends Packet {
  group: THREE.Group; shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; base: number; target: number;
  /** how far above its place it is, in stage heights, and its speed */
  up: number; speed: number;
  turn: number; turnTo: number; leaving: boolean; landed: boolean; delay: number;
}

const TAU = Math.PI * 2;
const near = (angle: number, to: number) => to + Math.round((angle - to) / TAU) * TAU;

/** Products standing on a turntable. Throws when the browser has no WebGL. */
export async function createRingStage(canvas: HTMLCanvasElement, events: Events): Promise<RingStage> {
  const reduce = prefersReducedMotion();
  const studio = createStudio(canvas), { renderer, scene, camera } = studio;
  let shelf: ModelShelf;
  try { shelf = await ModelShelf.open(); } catch (error) { studio.dispose(); throw error; }

  let W = 1, H = 1, frame = 0, last = performance.now(), visible = true;
  let bodies: Body[] = [], held: string | null = null, front = -1;
  let spin = 0, spinTo: number | null = null, momentum = 0, height = 0;
  let drag: { id: number; x: number; moved: number } | null = null;

  function resize() {
    W = canvas.clientWidth || 1;
    H = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(W, H, false);
    const distance = Math.max(W, H) * 1.7;
    camera.aspect = W / H;
    camera.fov = (2 * Math.atan(H / 2 / distance)) / D2R;
    camera.position.set(0, 0, distance);
    camera.near = distance * 0.3;
    camera.far = distance * 4;
    camera.updateProjectionMatrix();
  }
  const staying = () => bodies.filter((body) => !body.leaving);
  const frontBody = () => staying().reduce<Body | null>((best, body) => (!best || Math.cos(body.base + spin) > Math.cos(best.base + spin) ? body : best), null);
  function aim() {
    const body = held === null ? null : staying().find((entry) => entry.item === held);
    spinTo = body ? near(spin, -body.target) : null;
  }

  function draw(now: number) {
    frame = visible ? requestAnimationFrame(draw) : 0;
    const dt = Math.min(0.04, (now - last) / 1000), ease = (rate: number) => (reduce ? 1 : 1 - Math.exp(-rate * dt));
    last = now;
    const covered = loading.covered();
    if (!drag && !covered) {
      if (spinTo !== null) spin += (spinTo - spin) * ease(5);
      else spin += (momentum + (reduce ? 0 : 0.22)) * dt;
      momentum *= Math.exp(-2.2 * dt);
    }
    const n = Math.max(3, staying().length), size = Math.min(H * 0.62, (W * 0.36) / (n * 0.105));
    height = height ? height + (size - height) * ease(6) : size;
    const count = staying().length, radius = count < 2 ? 0 : Math.min(W * 0.34, height * 0.135 * Math.max(3, count));

    for (const body of [...bodies]) {
      body.base += (body.target - body.base) * ease(6);
      body.turn += (body.turnTo - body.turn) * ease(7);
      if (body.leaving) {
        body.speed += 5 * dt;
        body.up += body.speed * dt;
        body.turn += 420 * dt;
        if (reduce || body.up > 1.3) {
          scene.remove(body.group, body.shadow);
          body.shadow.geometry.dispose();
          body.shadow.material.dispose();
          bodies = bodies.filter((entry) => entry !== body);
          continue;
        }
      } else if (covered) { /* wait for the loading screen to lift */ }
      else if (body.delay > 0) body.delay -= dt;
      else { // drops in and bounces a little
        body.speed += (-95 * body.up - 11 * body.speed) * dt;
        body.up += body.speed * dt;
        if (!body.landed && body.up <= 0.02) { body.landed = true; events.onLand(body.flavour); }
      }
      const angle = body.base + spin, depth = Math.cos(angle), bob = reduce ? 0 : Math.sin(now / 900 + body.target * 3) * height * 0.012;
      const k = height / BAR_H, x = Math.sin(angle) * radius, z = (depth - 1) * radius, floor = -H * 0.04 + (1 - depth) * height * 0.09;
      body.group.position.set(x, floor + (covered ? 0 : body.up * H) + bob, z);
      body.group.scale.setScalar(k);
      body.group.rotation.set(0, angle + body.turn * D2R, -(Math.sin(angle) * 2 + body.speed * 1.5) * D2R);
      body.shadow.position.set(x, floor - height * 0.51, z);
      body.shadow.scale.setScalar(k);
      body.shadow.material.opacity = clamp(1 - body.up * 2);
    }
    const now0 = frontBody()?.flavour ?? -1;
    if (now0 !== front) { front = now0; if (front >= 0) events.onFront(front); }
    renderer.render(scene, camera);
  }

  const flip = () => { const body = frontBody(); if (body) body.turnTo += 180; };
  const down = (e: PointerEvent) => { drag = { id: e.pointerId, x: e.clientX, moved: 0 }; momentum = 0; canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, turn = dx / Math.max(120, W * 0.3);
    drag.x = e.clientX;
    drag.moved += Math.abs(dx);
    if (drag.moved < 5) return;
    spinTo = null;
    spin += turn;
    momentum = clamp(turn * 45, -7, 7);
  };
  const up = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    if (e.type === "pointerup" && drag.moved < 5) flip();
    if (reduce) momentum = 0;
    drag = null;
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !frame) { last = performance.now(); frame = requestAnimationFrame(draw); }
  });
  seen.observe(canvas);
  resize();
  frame = requestAnimationFrame(draw);

  return {
    setPackets(packets) {
      const wanted = new Set(packets.map((packet) => packet.key));
      for (const body of bodies) if (!wanted.has(body.key)) { if (!body.leaving) body.speed = 0.6; body.leaving = true; }
      let fresh = 0;
      packets.forEach((packet, i) => {
        const target = (i / packets.length) * TAU, found = bodies.find((body) => body.key === packet.key && !body.leaving);
        if (found) { found.target = target; return; }
        const group = shelf.get(packet.model), shadow = floorShadow();
        scene.add(group, shadow);
        bodies.push({ ...packet, group, shadow, base: target, target, up: reduce ? 0 : 1.1, speed: 0, turn: 0, turnTo: 0, leaving: false, landed: reduce, delay: fresh++ * 0.12 });
      });
      aim();
    },
    focus(item) { held = item; aim(); },
    flip,
    dispose() {
      visible = false;
      cancelAnimationFrame(frame);
      sizes.disconnect();
      seen.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      for (const { shadow } of bodies) { shadow.geometry.dispose(); shadow.material.dispose(); }
      shelf.release();
      studio.dispose();
    },
  };
}
