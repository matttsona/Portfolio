// The sky behind the heading and the link: it goes on, and its stars thin out towards the letters. What counts
// is the distance from the letters themselves and from the link's frame, not from a box round them; and a star
// is there or it is not, as everywhere in this drawing. Worked out once for a layout.
import { fbm, hash2 } from "../hub/harbour/art/noise";
import { penOf, surface } from "./art";
import type { Place, Rect } from "./layout";

/** The words as the page has laid them out (CSS px, from the stage's corner). */
export interface Lettering {
  font: string;
  size: number;
  chars: { char: string; left: number; top: number }[];
  /** The link's frame: nothing inside it. */
  link: Rect;
}

/** Whether what is drawn at a pixel of the view stays; `reach`: how far it extends from there (art px). */
export type Keeps = (x: number, y: number, reach?: number) => boolean;

/** Closer than this nothing is drawn: it would read as an accent or a dot (a share of the type's size, CSS px; round the frame). */
const BARE = { share: 0.1, least: 4, frame: 3 } as const;
/** From there to the whole sky (a share of the type's size, within bounds, CSS px). */
const THINS = { share: 1, least: 34, most: 56 } as const;
/** How uneven that is, and over how many art px. */
const UNEVEN = { by: 0.5, over: 15 } as const;

export function readLettering(heading: Element, link: Element, from: DOMRect): Lettering {
  const style = getComputedStyle(heading), chars: Lettering["chars"] = [], range = document.createRange();
  const texts = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    [...(node.nodeValue ?? "")].reduce((at, char) => {
      if (char.trim()) {
        range.setStart(node, at);
        range.setEnd(node, at + char.length);
        const box = range.getBoundingClientRect();
        if (box.width) chars.push({ char, left: box.left - from.left, top: box.top - from.top });
      }
      return at + char.length;
    }, 0);
  }
  const box = link.getBoundingClientRect();
  return {
    font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`, size: parseFloat(style.fontSize), chars,
    link: { left: box.left - from.left, top: box.top - from.top, right: box.right - from.left, bottom: box.bottom - from.top },
  };
}

export function* clearing({ font, size, chars, link }: Lettering, { cols, horizon, words, unit }: Place): Generator<void, Keeps, void> {
  const bare = Math.max(BARE.least, size * BARE.share), thins = Math.max(THINS.least, Math.min(THINS.most, size * THINS.share));
  const margin = Math.ceil((bare + thins) / unit) + 2;
  const left = Math.max(0, Math.floor(words.left) - margin), top = Math.max(0, Math.floor(words.top) - margin);
  const width = Math.min(cols, Math.ceil(words.right) + margin) - left, height = Math.min(horizon, Math.ceil(words.bottom) + margin) - top;
  if (width < 1 || height < 1) return () => true;

  // The letters, as large as they are on the page.
  const pen = surface(width, height).getContext("2d", { willReadFrequently: true }) ?? penOf(surface(width, height));
  pen.setTransform(1 / unit, 0, 0, 1 / unit, -left, -top);
  pen.font = font;
  const ascent = pen.measureText("H").fontBoundingBoxAscent;
  for (const { char, left: x, top: y } of chars) pen.fillText(char, x, y + ascent);
  // (Some browsers refuse to have a canvas read: the block the words stand in will do, it is only stars.)
  let data: Uint8ClampedArray | null = null;
  try {
    data = pen.getImageData(0, 0, width, height).data;
  } catch {}
  yield;

  // How far every pixel is from them (CSS px), in two sweeps. The frame's own margin is a smaller one: it starts ahead.
  const away = new Float32Array(width * height).fill(1e6);
  if (data) for (let i = 0; i < away.length; i++) if (data[i * 4 + 3] > 40) away[i] = 0;
  if (!data) for (let y = Math.max(0, Math.floor(words.top) - top); y < Math.min(height, words.bottom - top); y++) away.fill(0, y * width + Math.floor(words.left) - left, y * width + Math.min(width, Math.ceil(words.right) - left));
  const frame = { left: Math.floor(link.left / unit) - left, right: Math.ceil(link.right / unit) - left, top: Math.floor(link.top / unit) - top, bottom: Math.ceil(link.bottom / unit) - top };
  for (let y = Math.max(0, frame.top); y < Math.min(height, frame.bottom); y++) away.fill(Math.max(0, bare - BARE.frame), y * width + Math.max(0, frame.left), y * width + Math.min(width, frame.right));
  const sweep = function* (step: 1 | -1): Generator<void, void, void> {
    const straight = unit, slanting = unit * Math.SQRT2, start = step === 1 ? 0 : height - 1;
    for (let k = 0; k < height; k++) {
      const y = start + k * step, row = y * width, before = k > 0 ? row - step * width : -1;
      for (let j = 0; j < width; j++) {
        const x = step === 1 ? j : width - 1 - j;
        let d = away[row + x];
        if (j > 0) d = Math.min(d, away[row + x - step] + straight);
        if (before >= 0) {
          d = Math.min(d, away[before + x] + straight);
          if (x > 0) d = Math.min(d, away[before + x - 1] + slanting);
          if (x < width - 1) d = Math.min(d, away[before + x + 1] + slanting);
        }
        away[row + x] = d;
      }
      if (k % 64 === 63) yield;
    }
  };
  yield* sweep(1);
  yield* sweep(-1);

  return (x, y, reach = 0) => {
    const col = Math.round(x) - left, row = Math.round(y) - top;
    if (col < 0 || row < 0 || col >= width || row >= height) return true;
    const far = (away[row * width + col] - reach * unit - bare) / thins;
    if (far <= 0) return false;
    // (The first ones come soon: it is the sky that goes on, not a hole in it.)
    const t = far ** 0.75;
    // (Uneven in between, not at the ends.)
    return t >= 1 || hash2(x, y, 91) < t + (fbm(x, y, UNEVEN.over, 92) - 0.5) * UNEVEN.by * 4 * t * (1 - t);
  };
}
