import { inflateSync } from "node:zlib";
import type { Page } from "@playwright/test";

export type Rgb = readonly [number, number, number];

/** Minimal decoder for the 8-bit truecolour PNGs Playwright screenshots produce. */
export function decodePng(png: Buffer): { width: number; height: number; channels: number; data: Buffer } {
  let offset = 8, width = 0, height = 0, channels = 4;
  const chunks: Buffer[] = [];
  while (offset < png.length) {
    const length = png.readUInt32BE(offset), type = png.toString("latin1", offset + 4, offset + 8);
    const body = png.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4);
      if (body[8] !== 8 || (body[9] !== 2 && body[9] !== 6) || body[12] !== 0) throw new Error("Unsupported PNG format");
      channels = body[9] === 6 ? 4 : 3;
    } else if (type === "IDAT") chunks.push(body);
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(chunks)), stride = width * channels;
  const data = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], line = y * (stride + 1) + 1, out = y * stride;
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? data[out + x - channels] : 0;
      const up = y ? data[out + x - stride] : 0;
      const corner = y && x >= channels ? data[out + x - stride - channels] : 0;
      let predicted = 0;
      if (filter === 1) predicted = left;
      else if (filter === 2) predicted = up;
      else if (filter === 3) predicted = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner, a = Math.abs(p - left), b = Math.abs(p - up), c = Math.abs(p - corner);
        predicted = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      data[out + x] = (raw[line + x] + predicted) & 255;
    }
  }
  return { width, height, channels, data };
}

/** Colours actually painted on one CSS-pixel row, between x0 (inclusive) and x1 (exclusive). */
export async function paintedRow(page: Page, y: number, x0: number, x1: number): Promise<Rgb[]> {
  const from = Math.floor(x0), width = Math.max(1, Math.ceil(x1) - from);
  const image = decodePng(await page.screenshot({ clip: { x: from, y, width, height: 1 }, scale: "css", animations: "disabled" }));
  return Array.from({ length: image.width }, (_, x) => {
    const i = x * image.channels;
    return [image.data[i], image.data[i + 1], image.data[i + 2]] as const;
  });
}

/** Colours painted on one CSS-pixel column, between y0 (inclusive) and y1 (exclusive), in one capture. */
export async function paintedColumn(page: Page, x: number, y0: number, y1: number): Promise<Rgb[]> {
  const from = Math.floor(y0), height = Math.max(1, Math.ceil(y1) - from);
  const image = decodePng(await page.screenshot({ clip: { x: Math.floor(x), y: from, width: 1, height }, scale: "css", animations: "disabled" }));
  return Array.from({ length: image.height }, (_, y) => {
    const i = y * image.width * image.channels;
    return [image.data[i], image.data[i + 1], image.data[i + 2]] as const;
  });
}

/** Colours painted in a rectangle of CSS pixels, row by row, in one capture. */
export async function paintedArea(page: Page, area: { left: number; top: number; right: number; bottom: number }): Promise<Rgb[]> {
  const x = Math.ceil(area.left), y = Math.ceil(area.top);
  const clip = { x, y, width: Math.floor(area.right) - x, height: Math.floor(area.bottom) - y };
  const image = decodePng(await page.screenshot({ clip, scale: "css", animations: "disabled" }));
  return Array.from({ length: image.width * image.height }, (_, p) => {
    const i = p * image.channels;
    return [image.data[i], image.data[i + 1], image.data[i + 2]] as const;
  });
}

export function parseRgb(color: string): Rgb {
  const [r, g, b] = color.match(/[\d.]+/g)!.map(Number);
  return [r, g, b];
}

export const distance = (a: Rgb, b: Rgb): number => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

/** The ink of the background's grain, one colour for both themes (scripts/make-grain.mjs): rgb and alpha. */
const GRAIN = [135, 133, 129, 0.227] as const;
/** What a speck of the grain paints on a background. */
export const speckOn = (background: Rgb): Rgb =>
  [0, 1, 2].map((i) => Math.round(background[i] + (GRAIN[i] - background[i]) * GRAIN[3])) as unknown as Rgb;

/** Paper: the background, or its grain (or, on a screen of 2.75 pixels to one, what lies between the two). */
export function isPaper(pixel: Rgb, background: Rgb, slack = 3): boolean {
  const speck = speckOn(background);
  return pixel.every((value, i) => value >= Math.min(background[i], speck[i]) - slack && value <= Math.max(background[i], speck[i]) + slack);
}
