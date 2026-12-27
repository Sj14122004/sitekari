import * as THREE from "three";
import { site } from "@/config/site";
import { context2d, fontFamily } from "./art";
import { BAR_BOXES, FLAVOURS, SHEET_W } from "./data";
import { clamp, D2R, mixHex } from "./motion";

/** Bar height in units (width = 1), from the art's padded crop. */
export const BAR_H = (849 + 8) / (403 + 8);

/** A bar in screen space: x, y = centre in px, h = height in px, angles in CSS degrees. */
export interface BarState {
  x: number; y: number; h: number;
  rx?: number; ry?: number; rz?: number; z?: number;
  op?: number; shadow?: number; sx?: number; sy?: number;
}
type FaceMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
export interface Bar {
  group: THREE.Group;
  front: FaceMesh;
  back: FaceMesh;
  shadow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  flavour: number;
  /** position on the arc, or null when it is not on the arc */
  slot: number | null;
}
interface Faces { front: THREE.CanvasTexture; back: THREE.CanvasTexture }

/** The wrapper: two puffed surfaces (front, back) that meet at the edges, with crimped seals top and bottom. */
function bagSurface(side: 1 | -1) {
  const g = new THREE.PlaneGeometry(1, BAR_H, 30, 64);
  const p = g.attributes.position, uv = g.attributes.uv;
  const crimp = 0.062; // crimp band, as a share of the height
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const ex = Math.abs(2 * u - 1), ev = Math.min(v, 1 - v);
    let z: number;
    if (ev < crimp) {
      z = 0.006 + 0.006 * Math.abs(Math.sin(u * Math.PI * 34)); // flat seal with vertical crimp teeth
    } else {
      const across = Math.pow(Math.max(0, 1 - Math.pow(ex, 2.6)), 0.62);
      const along = Math.pow(clamp((ev - crimp) / 0.11), 0.7);
      z = 0.012 + 0.118 * across * along;
      z += 0.004 * Math.sin(u * 23 + v * 31) * across; // faint crinkle
    }
    p.setZ(i, side * z);
    if (side < 0) uv.setX(i, 1 - u);
  }
  if (side < 0 && g.index) { // face outwards on the back
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 2]; idx[i + 2] = t; }
  }
  g.computeVertexNormals();
  return g;
}

function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 256;
  const x = context2d(c), g = x.createRadialGradient(64, 128, 4, 64, 128, 64);
  g.addColorStop(0, "rgba(30,18,40,.55)");
  g.addColorStop(1, "rgba(30,18,40,0)");
  x.setTransform(1, 0, 0, 2, 0, 0);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** One shared bar shape, with every flavour's art wrapped onto it. */
export class BarKit {
  private readonly geoFront = bagSurface(1);
  private readonly geoBack = bagSurface(-1);
  private readonly geoShadow = new THREE.PlaneGeometry(1.25, BAR_H * 1.04);
  private readonly shadowMap = shadowTexture();
  private readonly bars: Bar[] = [];
  private faces: Faces[] = [];
  private disposed = false;

  constructor(private readonly scene: THREE.Scene) {}

  make(): Bar {
    const material = () => new THREE.MeshPhysicalMaterial({
      transparent: true, alphaTest: 0.5, roughness: 0.45, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.32, envMapIntensity: 0.42,
    });
    const group = new THREE.Group();
    group.rotation.order = "ZYX";
    const front = new THREE.Mesh(this.geoFront, material()), back = new THREE.Mesh(this.geoBack, material());
    group.add(front, back);
    const shadow = new THREE.Mesh(this.geoShadow, new THREE.MeshBasicMaterial({ map: this.shadowMap, transparent: true, depthWrite: false }));
    shadow.renderOrder = -1;
    this.scene.add(group, shadow);
    const bar: Bar = { group, front, back, shadow, flavour: -1, slot: null };
    front.userData.bar = back.userData.bar = bar;
    this.bars.push(bar);
    return bar;
  }

  setFlavour(bar: Bar, flavour: number) {
    const faces = this.faces[flavour];
    if (bar.flavour === flavour || !faces) return;
    bar.flavour = flavour;
    bar.front.material.map = faces.front;
    bar.back.material.map = faces.back;
    bar.front.material.needsUpdate = bar.back.material.needsUpdate = true;
  }

  place(bar: Bar, S: BarState, vw: number, vh: number) {
    const k = S.h / BAR_H, x = S.x - vw / 2, y = vh / 2 - S.y;
    bar.group.position.set(x, y, S.z ?? 0);
    bar.group.scale.set(k * (S.sx || 1), k * (S.sy || 1), k);
    bar.group.rotation.set((S.rx ?? 0) * D2R, (S.ry ?? 0) * D2R, -(S.rz ?? 0) * D2R);
    const op = S.op ?? 1;
    bar.front.material.opacity = bar.back.material.opacity = op;
    bar.group.visible = op > 0.01;
    // soft contact shadow behind the bar
    const { shadow } = bar;
    shadow.visible = bar.group.visible;
    shadow.position.set(x, y - S.h * 0.05, (S.z ?? 0) - S.h * 0.32);
    shadow.scale.set(k * Math.max(0.3, Math.abs(Math.cos((S.ry ?? 0) * D2R))), k, 1);
    shadow.rotation.z = -(S.rz ?? 0) * D2R;
    shadow.material.opacity = 0.5 * op * (S.shadow ?? 1);
  }

  /** Front = the wrapper art from the sheet. Back = drawn here in the same silhouette. */
  async loadTextures(sheet: HTMLCanvasElement) {
    const display = fontFamily("archivo"), mono = fontFamily("mono");
    await Promise.all([`400 40px ${display}`, `400 20px ${mono}`, `500 20px ${mono}`].map((font) => document.fonts.load(font).catch(() => [])));
    if (this.disposed) return;
    const sc = sheet.width / SHEET_W;
    this.faces = FLAVOURS.map((_, f) => {
      const b = BAR_BOXES[f], pad = 4;
      const crop = [(b[0] - pad) * sc, (b[1] - pad) * sc, (b[2] + pad * 2) * sc, (b[3] + pad * 2) * sc] as const;
      const W = Math.round((b[2] + pad * 2) * 1.5 * 0.75), H = Math.round(W * BAR_H);
      const front = document.createElement("canvas"), back = document.createElement("canvas");
      front.width = back.width = W;
      front.height = back.height = H;
      context2d(front).drawImage(sheet, ...crop, 0, 0, W, H);
      const x = context2d(back);
      x.save();
      x.translate(W, 0);
      x.scale(-1, 1);
      x.drawImage(sheet, ...crop, 0, 0, W, H);
      x.restore();
      drawBack(x, W, H, f, display, mono);
      return { front: toTexture(front), back: toTexture(back) };
    });
  }

  dispose() {
    this.disposed = true;
    for (const bar of this.bars) {
      this.scene.remove(bar.group, bar.shadow);
      bar.front.material.dispose();
      bar.back.material.dispose();
      bar.shadow.material.dispose();
    }
    for (const face of this.faces) { face.front.dispose(); face.back.dispose(); }
    this.geoFront.dispose();
    this.geoBack.dispose();
    this.geoShadow.dispose();
    this.shadowMap.dispose();
  }
}

function toTexture(canvas: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const NUTRITION = [["Calories", "210"], ["Protein", "12 g"], ["Total fat", "9 g"], ["Carbohydrate", "22 g"], ["Fibre", "6 g"], ["Sugars", "8 g"], ["Salt", "0.2 g"]] as const;

/** Prints the back of the wrapper: name, nutrition panel, ingredients and barcode. */
function drawBack(x: CanvasRenderingContext2D, W: number, H: number, f: number, display: string, mono: string) {
  const flavour = FLAVOURS[f];
  x.globalCompositeOperation = "source-atop";
  const band = H * 0.075;
  x.fillStyle = flavour.colour;
  x.globalAlpha = 0.9; x.fillRect(0, band, W, H - band * 2);
  x.globalAlpha = 0.35; x.fillRect(0, 0, W, band); x.fillRect(0, H - band, W, band);
  x.globalAlpha = 1;
  const sheen = x.createLinearGradient(0, 0, W, 0);
  sheen.addColorStop(0, "rgba(0,0,0,.10)"); sheen.addColorStop(0.28, "rgba(255,255,255,.14)"); sheen.addColorStop(0.5, "rgba(255,255,255,0)");
  sheen.addColorStop(0.8, "rgba(0,0,0,.04)"); sheen.addColorStop(1, "rgba(0,0,0,.14)");
  x.fillStyle = sheen; x.fillRect(0, band, W, H - band * 2);

  const ink = mixHex(flavour.colour, "#1c1a1f", 0.78);
  x.fillStyle = ink; x.textAlign = "center"; x.textBaseline = "alphabetic";
  x.font = `400 ${W * 0.085}px ${display}`; x.fillText(site.name.toUpperCase(), W / 2, H * 0.15);
  x.font = `500 ${W * 0.042}px ${mono}`; x.fillText(`${flavour.name.toUpperCase()} · 50 G`, W / 2, H * 0.185);

  // nutrition panel
  const px = W * 0.15, pw = W * 0.70, py = H * 0.215, ph = H * 0.36;
  x.fillStyle = "rgba(255,255,255,.92)";
  x.beginPath(); x.roundRect(px, py, pw, ph, W * 0.03); x.fill();
  x.fillStyle = "#1c1a1f"; x.textAlign = "left";
  x.font = `400 ${W * 0.058}px ${display}`; x.fillText("NUTRITION", px + W * 0.04, py + H * 0.04);
  x.font = `400 ${W * 0.032}px ${mono}`; x.fillText("Serving size 1 bar (50 g)", px + W * 0.04, py + H * 0.064);
  let yy = py + H * 0.083;
  x.fillRect(px + W * 0.04, yy, pw - W * 0.08, H * 0.004);
  yy += H * 0.008;
  NUTRITION.forEach(([label, value], i) => {
    yy += H * 0.034;
    x.font = `${i < 2 ? 500 : 400} ${W * 0.04}px ${mono}`;
    x.textAlign = "left"; x.fillText(label, px + W * 0.04, yy);
    x.textAlign = "right"; x.fillText(value, px + pw - W * 0.04, yy);
    x.globalAlpha = 0.25; x.fillRect(px + W * 0.04, yy + H * 0.008, pw - W * 0.08, 1.5); x.globalAlpha = 1;
  });

  // ingredients
  x.fillStyle = ink; x.textAlign = "left";
  x.font = `500 ${W * 0.036}px ${mono}`; x.fillText("INGREDIENTS", W * 0.15, H * 0.62);
  x.font = `400 ${W * 0.034}px ${mono}`;
  let line = "", ly = H * 0.645;
  for (const word of flavour.ingredients.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (x.measureText(next).width > W * 0.70) { x.fillText(line, W * 0.15, ly); ly += H * 0.022; line = word; } else line = next;
  }
  x.fillText(line, W * 0.15, ly);

  // barcode
  const bx = W * 0.27, by = H * 0.735, bw = W * 0.46, bh = H * 0.07;
  x.fillStyle = "rgba(255,255,255,.92)";
  x.beginPath(); x.roundRect(bx - W * 0.03, by - H * 0.01, bw + W * 0.06, bh + H * 0.04, W * 0.02); x.fill();
  x.fillStyle = "#1c1a1f";
  let seed = f * 97 + 13;
  const random = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let cx = bx; cx < bx + bw;) {
    const w = (1 + Math.floor(random() * 3)) * W * 0.006;
    if (random() > 0.4) x.fillRect(cx, by, w, bh);
    cx += w + W * 0.005;
  }
  x.font = `400 ${W * 0.026}px ${mono}`; x.textAlign = "center"; x.fillText(`5 060 41${20 + f} 0${31 + f * 7} 8`, W / 2, by + bh + H * 0.022);
  x.fillStyle = ink; x.font = `500 ${W * 0.034}px ${mono}`; x.fillText("PRESSED, NOT BAKED", W / 2, H * 0.885);
}
