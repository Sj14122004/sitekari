import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { site } from "@/config/site";
import { findProduct, type Product } from "@/lib/products";
import { context2d, fontFamily, prepareArt } from "./art";
import { BAR_H, BarKit } from "./bar3d";
import { BIT_BOXES, FLAVOURS, SHEET_W } from "./data";
import { mixHex } from "./motion";

const INK = "#1c1a1f", CREAM = "#f0e8e0";

/** A renderer and a lit scene with the same light as the home page. Throws when the browser has no WebGL. */
export function createStudio(canvas?: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 100);
  const pmrem = new THREE.PMREMGenerator(renderer), room = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();
  scene.environment = room.texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(-300, 500, 900);
  scene.add(new THREE.AmbientLight(0xffffff, 0.55), key);
  return { renderer, scene, camera, dispose() { room.dispose(); renderer.dispose(); renderer.forceContextLoss(); } };
}

/**
 * 3D models of every product, made in code. All stand on the same floor (y = -BAR_H / 2) and a bar is 1 wide.
 * `get` returns a copy that shares its shapes and materials.
 */
export class ModelShelf {
  private readonly bars = new BarKit(new THREE.Scene());
  private readonly ready = new Map<string, THREE.Group>();
  private readonly trash: { dispose: () => void }[] = [];
  private display = ""; private mono = "";

  private constructor(private readonly sheet: HTMLCanvasElement) {}
  private static shared: Promise<ModelShelf> | null = null;
  private static users = 0;
  /** One shelf serves every 3D view on the page. Give it back with `release`. */
  static open() {
    ModelShelf.users++;
    return (ModelShelf.shared ??= ModelShelf.load().catch((error) => { ModelShelf.shared = null; ModelShelf.users = 0; throw error; }));
  }
  release() {
    ModelShelf.users--;
    setTimeout(() => { // the next page may still want it
      if (ModelShelf.users > 0 || !ModelShelf.shared) return;
      ModelShelf.shared = null;
      this.dispose();
    }, 1500);
  }
  private static async load() {
    const shelf = new ModelShelf(await prepareArt());
    await shelf.bars.loadTextures(shelf.sheet); // also loads the fonts
    shelf.display = fontFamily("archivo");
    shelf.mono = fontFamily("mono");
    return shelf;
  }

  get(id: string): THREE.Group {
    let model = this.ready.get(id);
    if (!model) {
      const product = findProduct(id);
      if (!product) throw new Error(`No product ${id}`);
      model = this.build(product);
      this.ready.set(id, model);
    }
    return model.clone();
  }
  private dispose() {
    this.trash.forEach((thing) => thing.dispose());
    this.bars.dispose();
  }

  private build(product: Product) {
    switch (product.type) {
      case "bars": return this.bar(product.flavour);
      case "packs": return this.box();
      case "protein": return this.tub(product);
      case "bites": return this.pouch(product);
      case "butter": return this.jar(product);
      case "shakers": return this.shaker(product);
    }
  }
  private keep<T extends { dispose: () => void }>(thing: T) { this.trash.push(thing); return thing; }
  private material(options: THREE.MeshPhysicalMaterialParameters) {
    return this.keep(new THREE.MeshPhysicalMaterial({ roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.32, envMapIntensity: 0.42, ...options }));
  }
  /** A round shape from [radius, height] points, bottom to top. */
  private lathe(points: [number, number][], material: THREE.Material) {
    return new THREE.Mesh(this.keep(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 64)), material);
  }
  private canvas(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(context2d(c));
    const t = this.keep(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  private stand(...parts: THREE.Object3D[]) {
    const inner = new THREE.Group(), outer = new THREE.Group();
    inner.add(...parts);
    inner.position.y = -BAR_H / 2;
    outer.add(inner);
    return outer;
  }

  private bar(flavour: number) {
    const bar = this.bars.make();
    this.bars.setFlavour(bar, flavour);
    bar.front.userData = bar.back.userData = {}; // the link back to the bar cannot be copied
    return new THREE.Group().add(bar.front, bar.back);
  }

  /** Brand, product name and ingredients, centred on cx inside a w by h area. */
  private print(x: CanvasRenderingContext2D, cx: number, w: number, h: number, flavour: number, kind: string, size: string) {
    const { name, colour } = FLAVOURS[flavour], ink = mixHex(colour, INK, 0.82), words = name.toUpperCase().split(" ");
    const fit = (text: string, px: number, max: number, font: string) => { x.font = `400 ${px}px ${font}`; const wide = x.measureText(text).width; if (wide > max) x.font = `400 ${(px * max) / wide}px ${font}`; };
    x.fillStyle = ink; x.textAlign = "center"; x.textBaseline = "alphabetic";
    fit(site.name.toUpperCase(), h * 0.085, w * 0.6, this.display); x.fillText(site.name.toUpperCase(), cx, h * 0.15);
    const longest = words.reduce((a, b) => (a.length > b.length ? a : b));
    fit(longest, h * 0.15, w * 0.8, this.display);
    const step = h * 0.14, top = words.length > 1 ? h * 0.31 : h * 0.38;
    words.forEach((word, i) => x.fillText(word, cx, top + i * step));
    const b = BIT_BOXES[flavour], sc = this.sheet.width / SHEET_W, bh = h * 0.32, bw = (bh * b[2]) / b[3];
    x.drawImage(this.sheet, b[0] * sc, b[1] * sc, b[2] * sc, b[3] * sc, cx - bw / 2, h * 0.49, bw, bh);
    fit(kind, h * 0.052, w * 0.8, this.mono); x.fillText(kind, cx, h * 0.89);
    fit(size, h * 0.045, w * 0.8, this.mono); x.fillText(size, cx, h * 0.95);
  }
  /** A label around a round product, with the same print on the front and the back. */
  private label(radius: number, height: number, y: number, flavour: number, kind: string, size: string, topRadius = radius) {
    const W = 1280, H = Math.round((W * height) / (Math.PI * (radius + topRadius)));
    const map = this.canvas(W, H, (x) => {
      x.fillStyle = FLAVOURS[flavour].colour; x.fillRect(0, 0, W, H);
      x.fillStyle = CREAM; x.fillRect(0, 0, W, H * 0.018); x.fillRect(0, H * 0.982, W, H * 0.018);
      for (const cx of [0, W / 2, W]) this.print(x, cx, W * 0.3, H, flavour, kind, size);
    });
    const mesh = new THREE.Mesh(this.keep(new THREE.CylinderGeometry(topRadius, radius, height, 64, 1, true)), this.material({ map }));
    mesh.position.y = y;
    mesh.rotation.y = Math.PI; // the middle of the label faces forward
    return mesh;
  }

  private tub({ flavour }: Product) {
    const body = this.material({ color: CREAM }), lid = this.material({ color: INK, roughness: 0.6 });
    const ribs: [number, number][] = [[0, 1.5], [0.72, 1.5]];
    for (let i = 0; i <= 8; i++) ribs.push([i % 2 ? 0.7 : 0.72, 1.53 + i * 0.028]);
    ribs.push([0.68, 1.79], [0, 1.79]);
    return this.stand(
      this.lathe([[0, 0], [0.64, 0], [0.69, 0.05], [0.69, 1.4], [0.64, 1.48], [0.62, 1.52]], body),
      this.label(0.706, 1.26, 0.72, flavour, "PLANT PROTEIN", "500 G"),
      this.lathe(ribs, lid),
    );
  }
  private jar({ flavour }: Product) {
    const butter = this.material({ color: mixHex(FLAVOURS[flavour].colour, "#7a4a22", 0.55), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.9 });
    return this.stand(
      this.lathe([[0, 0], [0.5, 0], [0.58, 0.07], [0.58, 0.98], [0.5, 1.1], [0.47, 1.14]], butter),
      this.label(0.594, 0.76, 0.53, flavour, "NUT BUTTER", "250 G"),
      this.lathe([[0, 1.12], [0.53, 1.12], [0.54, 1.14], [0.54, 1.34], [0.52, 1.37], [0, 1.37]], this.material({ color: CREAM })),
    );
  }
  private shaker({ flavour }: Product) {
    const { colour } = FLAVOURS[flavour], dark = this.material({ color: INK, roughness: 0.55 });
    const spout = this.lathe([[0, 1.72], [0.13, 1.72], [0.12, 1.9], [0, 1.92]], this.material({ color: colour }));
    spout.position.x = 0.2;
    const loop = new THREE.Mesh(this.keep(new THREE.TorusGeometry(0.17, 0.035, 12, 40)), dark);
    loop.position.set(-0.2, 1.8, 0);
    return this.stand(
      this.lathe([[0, 0], [0.39, 0], [0.42, 0.04], [0.52, 1.44], [0.52, 1.46]], this.material({ color: CREAM, roughness: 0.3 })),
      this.label(0.437, 1, 0.72, flavour, "SHAKE IT", "600 ML", 0.508),
      this.lathe([[0, 1.44], [0.55, 1.44], [0.56, 1.47], [0.55, 1.66], [0.48, 1.73], [0, 1.74]], dark), spout, loop,
    );
  }
  private pouch({ flavour }: Product) {
    const { colour } = FLAVOURS[flavour], W = 640, H = 882;
    const face = (back: boolean) => this.canvas(W, H, (x) => {
      x.beginPath(); x.roundRect(4, 4, W - 8, H - 8, 33); x.clip();
      x.fillStyle = colour; x.fillRect(0, 0, W, H);
      x.fillStyle = mixHex(colour, CREAM, 0.55); x.fillRect(0, 0, W, H * 0.09);
      x.fillStyle = mixHex(colour, INK, 0.35); x.fillRect(0, H * 0.092, W, 6);
      x.save(); x.translate(0, H * 0.08); this.print(x, W / 2, W, H * 0.9, flavour, back ? "PRESSED, NOT BAKED" : "PROTEIN BITES", "120 G"); x.restore();
    });
    // the bar's puffed wrapper, wider and fuller
    const bar = this.bars.make();
    const [front, back] = [bar.front, bar.back].map((side, i) => new THREE.Mesh(side.geometry, this.material({ map: face(i === 1), transparent: true, alphaTest: 0.5 })));
    const both = new THREE.Group().add(front, back);
    both.scale.set(1.28, 0.85, 2.1);
    both.position.y = (BAR_H * 0.85) / 2;
    return this.stand(both);
  }
  /** An open box with one bar of every flavour looking out. */
  private box() {
    const W = 1120, H = 504, card = this.material({ color: "#e6d9cc", roughness: 0.8, clearcoat: 0 });
    const map = this.canvas(W, H, (x) => {
      x.fillStyle = CREAM; x.fillRect(0, 0, W, H);
      FLAVOURS.forEach(({ colour }, i) => { x.fillStyle = colour; x.fillRect((i * W) / 5, H * 0.84, W / 5 + 1, H * 0.16); });
      x.fillStyle = INK; x.textAlign = "center";
      x.font = `400 ${H * 0.24}px ${this.display}`; x.fillText(site.name.toUpperCase(), W / 2, H * 0.4);
      x.font = `400 ${H * 0.085}px ${this.mono}`; x.fillText("ALL FIVE FLAVOURS, 5 X 50 G", W / 2, H * 0.62);
    });
    const face = this.material({ map, roughness: 0.75, clearcoat: 0 }), w = 1.78, h = 0.8, d = 0.62, t = 0.03;
    const panel = (sx: number, sy: number, sz: number, px: number, py: number, pz: number, material: THREE.Material | THREE.Material[]) => {
      const mesh = new THREE.Mesh(this.keep(new THREE.BoxGeometry(sx, sy, sz)), material);
      mesh.position.set(px, py, pz);
      return mesh;
    };
    const bars = FLAVOURS.map((_, i) => {
      const bar = this.bar(i);
      bar.scale.setScalar(0.72);
      bar.position.set((i - 2) * 0.31, 0.82 + (i % 2 ? 0.05 : 0), i % 2 ? -0.13 : 0.11);
      bar.rotation.z = (2 - i) * 0.055;
      return bar;
    });
    return this.stand(
      panel(w, h, t, 0, h / 2, d / 2, [card, card, card, card, face, card]), panel(w, h * 1.25, t, 0, h * 0.625, -d / 2, [card, card, card, card, card, face]),
      panel(t, h, d, -w / 2, h / 2, 0, card), panel(t, h, d, w / 2, h / 2, 0, card), panel(w, t, d, 0, t / 2, 0, card), ...bars,
    );
  }
}

let shadowMap: THREE.CanvasTexture | null = null;
/** A soft round shadow for the floor under a model. */
export function floorShadow() {
  if (!shadowMap) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = context2d(c), g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, "rgba(30,18,40,.6)"); g.addColorStop(1, "rgba(30,18,40,0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    shadowMap = new THREE.CanvasTexture(c);
  }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
  shadow.renderOrder = -1;
  return shadow;
}
