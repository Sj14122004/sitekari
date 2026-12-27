import { site } from "@/config/site";
import { BAR_BOXES, SHEET, SHEET_W, type Box } from "./data";

/** next/font gives each family its own CSS variable, so canvas text reads the names from there. */
export function fontFamily(name: "archivo" | "inter" | "mono") {
  return getComputedStyle(document.documentElement).getPropertyValue(`--font-${name}`).trim() || "sans-serif";
}
export function context2d(canvas: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings) {
  const context = canvas.getContext("2d", options);
  if (!context) throw new Error("2D canvas is not available");
  return context;
}

// where the brand name is printed on each wrapper, in source pixels from the wrapper's corner
const NAME = { side: 85, top: 145, bottom: 197, capTop: 151, capBottom: 191 };

/** Clears the name area with the wrapper's own colours, then prints the brand name in the same ink. */
function printName(x: CanvasRenderingContext2D, box: Box, sc: number, font: string) {
  const left = Math.round((box[0] + NAME.side) * sc), top = Math.round((box[1] + NAME.top) * sc);
  const w = Math.round((box[2] - NAME.side * 2) * sc), h = Math.round((NAME.bottom - NAME.top) * sc);
  const area = x.getImageData(left, top, w, h), { data } = area;
  const at = (col: number, row: number) => (row * w + col) * 4;
  const light = (i: number) => data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;

  // the ink is the average of the darkest tenth of the area
  const pixels = Array.from({ length: w * h }, (_, n) => n * 4).sort((a, b) => light(a) - light(b)).slice(0, Math.floor(w * h * 0.1));
  const ink = [0, 1, 2].map((c) => Math.round(pixels.reduce((sum, i) => sum + data[i + c], 0) / pixels.length));

  // every column fades from the wrapper colour just above the name to the colour just below it
  for (let col = 0; col < w; col++) {
    const above = [0, 1, 2].map((c) => (data[at(col, 0) + c] + data[at(col, 1) + c]) / 2);
    const below = [0, 1, 2].map((c) => (data[at(col, h - 1) + c] + data[at(col, h - 2) + c]) / 2);
    for (let row = 0; row < h; row++) for (let c = 0; c < 3; c++) data[at(col, row) + c] = above[c] + ((below[c] - above[c]) * row) / (h - 1);
  }
  x.putImageData(area, left, top);

  const cap = (NAME.capBottom - NAME.capTop) * sc, size = cap / 0.727; // Inter's capitals are 0.727em tall
  x.font = `800 ${size}px ${font}`;
  x.letterSpacing = `${size * 0.07}px`;
  x.textAlign = "center";
  x.textBaseline = "alphabetic";
  x.fillStyle = `rgb(${ink.join(",")})`;
  const widest = (box[2] - 95) * sc; // long names are squeezed to stay on the wrapper
  x.fillText(site.name.toUpperCase(), (box[0] + box[2] / 2) * sc + size * 0.035, (box[1] + NAME.capBottom) * sc, widest);
  x.letterSpacing = "0px";
}

let prepared: Promise<HTMLCanvasElement> | null = null;
/** Prepares the packet art once per visit and makes it the background of every flat packet (.spr). */
export function prepareArt() {
  prepared ??= (async () => {
    const sheet = await loadArt();
    document.documentElement.style.setProperty("--sheet", `url("${await sheetUrl(sheet)}")`);
    return sheet;
  })().catch((error) => { prepared = null; throw error; });
  return prepared;
}

/** The packet art sheet with the brand name from config/site.ts on every wrapper. */
async function loadArt() {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = SHEET;
  const inter = fontFamily("inter");
  await Promise.all([img.decode(), document.fonts.load(`800 40px ${inter}`)]);
  const sheet = document.createElement("canvas");
  sheet.width = img.naturalWidth;
  sheet.height = img.naturalHeight;
  const x = context2d(sheet, { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  for (const box of BAR_BOXES) printName(x, box, sheet.width / SHEET_W, inter);
  return sheet;
}

/** The finished sheet as an image address that CSS can use. */
function sheetUrl(sheet: HTMLCanvasElement) {
  return new Promise<string>((resolve, reject) => {
    sheet.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error("The packet art could not be prepared"))), "image/webp", 0.92);
  });
}
