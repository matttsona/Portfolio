// The text of a manifesto being printed as it is reached (spec 2026-12-21, revision d). Two gestures:
// - A block: a front crosses its lines from left to right, one after the other and a little together. Ahead
//   of it the paper is bare; on it, for a few letters, dots and signs that keep changing, thicker and
//   thicker; behind it the text, sharp and still.
// - A title: its letters are scattered about, small, like those that leave the story's symbol, and each finds
//   its place.
//
// The text itself is never touched: a block is clipped to what the front has passed, a title is transparent
// until its letters are in place, and both by one inline style, which goes at the end, on any error, or in
// LONGEST however things are. The signs and the letters are on a canvas of the block's own, laid in the scroller,
// so that they stay on their lines while the page scrolls. One callback on gsap.ticker, only while it prints.
//
// Each gesture is made ready first (it only reads the page) and started afterwards (it only writes on it), so
// that several that begin together cost one layout and not one each.
import { gsap } from "gsap";
import { Atlas, PageText, type Glyph } from "./letters";
import { cellHash } from "./symbol/render";

/** Seconds: a front across the widest line; the last line starts at most this much after the first, and the next one this much after. */
const LINE = 0.46, LINES = 0.32, STEP = 0.1;
/** No block is printed in less (s): with fewer lines its front is slower. */
const LEAST = 0.6;
/** The front, in signs; a sign's width and height as shares of the type's size; how often it changes (s). */
const FRONT = 9, SIGN = 0.56, SIGN_SIZE = 0.92, CHANGE = 0.05;
/** From the front's edge to the text: dots, then thicker and thicker. */
const SIGNS = [".", "·", ":", "-", "+", "=", "/", "x", "*", "%", "#", "@"] as const;
/** The share of the signs in the manifesto's colour. */
const ACCENT = 0.6;
/** A title: seconds of a letter's flight, of the wave along its lines, of the disorder in it. */
const FLY = 0.46, WAVE = 0.14, SCATTER = 0.12;
/** How far its letters are scattered (px), across and up or down, and how small they are: a chapter's, a section's; in a column narrower than this, less. */
const THROW = { large: [150, 62, 0.45], small: [46, 20, 0.7] } as const, COLUMN = 640;
/** Someone may be in front of it already: this much faster. */
const HURRY = 2.5;
/** A frame counts for no more than this (s); and however few they are, all is there after this (ms). */
const FRAME = 1 / 20, LONGEST = 2500;

interface Job {
  /** (None: only the text's edge, no signs.) */
  canvas: HTMLCanvasElement | null;
  /** Since its start, the wait before it included (negative). */
  time: number;
  rate: number;
  length: number;
  theme: string | undefined;
  timer: number;
  /** Atlases of its own, whose memory goes back. */
  own: HTMLCanvasElement[];
  draw(time: number): void;
}

const jobs = new Map<HTMLElement, Job>();
const theme = () => document.documentElement.dataset.theme;
/** Starts what is ready, `delay` seconds from now; nothing to print, and the text is there. */
export type Ready = (delay: number) => void;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export const isPrinting = (el: HTMLElement) => jobs.has(el);

/** For the tests, which see how long each print took by its own clock (s), its last frame and its pace: only in the Playwright build (--mode test). */
function noted(el: HTMLElement, { time, rate }: Job, frame: number): void {
  if (import.meta.env.MODE !== "test") return;
  ((window as { printTimes?: object[] }).printTimes ??= []).push({ el, time, frame, rate });
}

/** The text whole, at once, whatever was happening to it. */
export function endPrint(el: HTMLElement): void {
  el.style.clipPath = el.style.opacity = "";
  if (!el.getAttribute("style")) el.removeAttribute("style");
  const job = jobs.get(el);
  if (!job) return;
  jobs.delete(el);
  clearTimeout(job.timer);
  job.canvas?.remove();
  // (Safari may keep a canvas for long after nobody has it.)
  for (const canvas of [job.canvas, ...job.own]) if (canvas) canvas.width = canvas.height = 0;
  if (!jobs.size) gsap.ticker.remove(tick);
}

/** It is wanted sooner. */
export function hurryPrint(el: HTMLElement): void {
  const job = jobs.get(el);
  if (!job) return;
  job.rate = HURRY;
  job.time = Math.max(0, job.time);
}

function tick(_time: number, delta: number): void {
  const seconds = Math.min(delta / 1000, FRAME), now = theme();
  for (const [el, job] of [...jobs]) {
    job.time += seconds * job.rate;
    try {
      if (job.time >= job.length) noted(el, job, seconds * job.rate);
      if (job.time >= job.length || job.theme !== now || !el.isConnected) endPrint(el);
      else if (job.time >= 0) job.draw(job.time);
    } catch (error) {
      endPrint(el);
      console.error(error);
    }
  }
}

/** A canvas for a box of the scroller (px of the viewport, now), to move with the page. */
function canvasOver(scroller: HTMLElement, left: number, top: number, width: number, height: number): { canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D; dpr: number } | null {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d"), dpr = devicePixelRatio || 1;
  if (!pen) return null;
  const box = scroller.getBoundingClientRect();
  canvas.className = "print";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = Math.ceil(width * dpr);
  canvas.height = Math.ceil(height * dpr);
  Object.assign(canvas.style, {
    left: `${left - box.left - scroller.clientLeft + scroller.scrollLeft}px`, top: `${top - box.top - scroller.clientTop + scroller.scrollTop}px`,
    width: `${canvas.width / dpr}px`, height: `${canvas.height / dpr}px`,
  });
  return { canvas, pen, dpr };
}

function begin(el: HTMLElement, scroller: HTMLElement, delay: number, job: Pick<Job, "canvas" | "length" | "draw"> & { own?: HTMLCanvasElement[] }): void {
  endPrint(el);
  if (!jobs.size) gsap.ticker.add(tick);
  if (job.canvas) scroller.append(job.canvas);
  jobs.set(el, { own: [], ...job, time: -delay, rate: 1, theme: theme(), timer: window.setTimeout(endPrint, LONGEST + delay * 1000, el) });
}

// ---- A block ----

interface Line {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The lines of a block's text, px of the viewport: what stands side by side (a table's cells) is one. */
function linesOf(el: HTMLElement): Line[] {
  const range = document.createRange();
  range.selectNodeContents(el);
  const lines: Line[] = [];
  const boxes = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0).sort((a, b) => a.top - b.top);
  for (const { left, right, top, bottom } of boxes) {
    const last = lines.at(-1);
    if (last && (top + bottom) / 2 < last.bottom) {
      last.left = Math.min(last.left, left);
      last.right = Math.max(last.right, right);
      // (Boxes of whole paragraphs are among them: a line is as tall as its smallest.)
      last.bottom = Math.min(last.bottom, Math.max(bottom, last.top + 1));
    } else lines.push({ left, right, top, bottom });
  }
  return lines;
}

/** The signs in a type and two colours, side by side; the last ones asked for are kept. */
const sheets = new Map<string, HTMLCanvasElement>();
function signsIn(font: string, width: number, height: number, colours: readonly string[]): HTMLCanvasElement {
  const key = `${font} ${width} ${height} ${colours.join()}`;
  let sheet = sheets.get(key);
  if (!sheet) {
    if (sheets.size > 11) sheets.clear();
    sheet = Object.assign(document.createElement("canvas"), { width: width * SIGNS.length, height: height * colours.length });
    const pen = sheet.getContext("2d")!;
    pen.font = font;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    colours.forEach((colour, row) => {
      pen.fillStyle = colour;
      SIGNS.forEach((sign, i) => pen.fillText(sign, (i + 0.5) * width, (row + 0.5) * height));
    });
    sheets.set(key, sheet);
  }
  return sheet;
}

/** Makes a block ready to be printed; `plain`: faster, and without the signs, for a page that flies by. */
export function readyBlock(el: HTMLElement, scroller: HTMLElement, plain = false): Ready {
  const box = el.getBoundingClientRect(), lines = linesOf(el);
  // No more than a screen of it can be seen by the time it is all there.
  const height = Math.min(box.height, scroller.clientHeight);
  const over = lines.length && !plain ? canvasOver(scroller, box.left, box.top, box.width, height) : null;
  if (!over && !(plain && lines.length)) return () => endPrint(el);
  const dpr = over?.dpr ?? 1, style = getComputedStyle(el), size = parseFloat(style.fontSize);
  // Whole device px, so that the signs stay crisp.
  const wide = Math.max(4, Math.round(size * SIGN * dpr)), tall = Math.ceil(size * 1.3 * dpr), cell = wide / dpr;
  const sheet = over && signsIn(`${Math.round(size * SIGN_SIZE * dpr)}px ${style.getPropertyValue("--font-mono") || "monospace"}`, wide, tall, [style.color, style.getPropertyValue("--accent").trim() || style.color]);
  const step = Math.min(STEP, LINES / Math.max(1, lines.length - 1));
  const across = Math.max(LINE, LEAST - (lines.length - 1) * step);
  const longest = Math.max(...lines.map((line) => line.right - line.left)), speed = (longest + FRONT * cell) / across;
  // Where each line's strip of the block ends: half way to the next.
  const ends = lines.map((line, i) => (i + 1 < lines.length ? (line.bottom + lines[i + 1].top) / 2 - box.top : box.height + 8));
  const seed = Math.round(box.top + scroller.scrollTop);

  const draw = (time: number) => {
    over?.pen.clearRect(0, 0, over.canvas.width, over.canvas.height);
    const change = Math.floor(time / CHANGE);
    // The paper already printed, as a staircase down the block; a little wider than it, for the marks of a list.
    const stairs = ["-48px -8px"];
    lines.forEach((line, i) => {
      const left = line.left - box.left, right = line.right - box.left;
      const head = Math.floor(((time - i * step) * speed) / cell), tail = head - FRONT, last = Math.ceil((right - left) / cell);
      const edge = tail <= 0 ? -48 : tail >= last ? box.width + 48 : left + tail * cell, from = i ? ends[i - 1] : -8;
      stairs.push(`${edge}px ${from}px`, `${edge}px ${ends[i]}px`);
      if (!over || !sheet || line.top - box.top > height || tail >= last) return;
      const y = Math.round(((line.top + line.bottom) / 2 - box.top) * dpr - tall / 2);
      for (let at = Math.max(0, tail); at < Math.min(head, last); at++) {
        // 0 at the front's edge, 1 where the text begins.
        const thick = (head - at) / FRONT, chance = cellHash(at, seed + i, change);
        if (chance > 0.35 + thick) continue;
        const sign = Math.max(0, Math.min(SIGNS.length - 1, Math.floor((thick + (cellHash(at, seed + i, change + 99) - 0.5) * 0.4) * SIGNS.length)));
        const row = cellHash(at, seed + i, 7) < ACCENT ? 1 : 0;
        over.pen.drawImage(sheet, sign * wide, row * tall, wide, tall, Math.round(left * dpr) + at * wide, y, wide, tall);
      }
    });
    stairs.push(`-48px ${ends.at(-1)}px`);
    el.style.clipPath = `polygon(${stairs.join()})`;
  };
  return (delay) => {
    begin(el, scroller, delay, { canvas: over?.canvas ?? null, length: across + (lines.length - 1) * step, draw });
    if (plain) hurryPrint(el);
    draw(0);
  };
}

// ---- A title ----

/** Makes a title's letters ready to come together. */
export function readyTitle(el: HTMLElement, scroller: HTMLElement): Ready {
  const box = el.getBoundingClientRect(), dpr = devicePixelRatio || 1, room = Math.min(1, box.width / COLUMN);
  const [far, high, small] = THROW[el.matches("h1, h2") ? "large" : "small"], across = far * room, upright = high * room;
  const atlas = new Atlas(dpr, 1024);
  const { places } = new PageText(el, { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity }, Infinity, atlas);
  // The letters stay in the column of the text, off the index beside it; a letter's own width may pass it.
  const left = box.left - 8, top = box.top - upright;
  const over = places.length ? canvasOver(scroller, left, top, box.width + 16, box.height + upright * 2) : null;
  if (!over) return () => endPrint(el);
  const { canvas, pen } = over;
  const letters = places.map((place, i): { glyph: Glyph; x: number; y: number; dx: number; dy: number; starts: number } => {
    const chance = (k: number) => cellHash(i, places.length, k);
    return {
      glyph: atlas.place(place.char, place.font, place.size, place.colour), x: place.x - left, y: place.y - top,
      dx: Math.max(box.left, Math.min(box.right, place.x + (chance(1) - 0.5) * 2 * across)) - place.x, dy: (chance(2) - 0.5) * 2 * upright,
      starts: WAVE * ((place.x - box.left) / Math.max(1, box.width)) + SCATTER * chance(3),
    };
  });
  atlas.paint();
  const draw = (time: number) => {
    pen.clearRect(0, 0, canvas.width, canvas.height);
    // (They come up all over the place, not all at once.)
    for (const { glyph, x, y, dx, dy, starts } of letters) {
      if (time < starts * 0.5) continue;
      const way = clamp01((time - starts) / FLY), done = way < 0.5 ? 4 * way ** 3 : 1 - (2 - 2 * way) ** 3 / 2;
      const scale = small + (1 - small) * done;
      const at = [(x + dx * (1 - done)) * dpr - glyph.midX * scale, (y + dy * (1 - done)) * dpr - glyph.midY * scale];
      if (way === 1) at[0] = Math.round(at[0]), at[1] = Math.round(at[1]);
      pen.drawImage(glyph.atlas, glyph.x, glyph.y, glyph.width, glyph.height, at[0], at[1], glyph.width * scale, glyph.height * scale);
    }
  };
  return (delay) => {
    begin(el, scroller, delay, { canvas, length: WAVE + SCATTER + FLY + 0.02, draw, own: [atlas.canvas] });
    el.style.opacity = "0";
  };
}
