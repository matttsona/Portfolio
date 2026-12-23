// The letters between a story and its text (passage.ts): the symbol's own, which come loose, hang in the
// air, and settle where the same letters stand in the text that is there by then. This file only knows
// where each one is at a given moment; when what happens is the passage's business.
//
// Each letter is a picture made once per character and type (an atlas), drawn on a canvas: some hundred
// drawImage a frame, no text layout. The canvases are three, one over the other, so that while the letters
// hang they can sway without a frame being drawn: the browser moves the three sheets by itself, also while
// the page is being swapped and nothing else can move.
import type { SymbolHold } from "./symbol/symbol";
import { cellHash } from "./symbol/render";
import { PaperCut, type Box } from "../paper-cover";

/** Letters in flight, at most: fewer on a small screen, which shows less text. */
const MOST = { small: 480, large: 1100 } as const;
const SMALL = 640;
/** Seconds: the wave from the symbol's edge to its heart, the disorder in it, a letter coming loose. */
const WAVE = 0.2, JITTER = 0.07, LOOSEN = 0.45;
/** All of them have left the picture by then. */
export const LOOSE = WAVE + JITTER;
/** Seconds: a letter's way to its place in the text; the text's last line starts this much after the first; the disorder. */
const FLY = 0.36, LINES = 0.12, SCATTER = 0.06;
/** Seconds: the letters that have no place in the text go out. */
const EXCESS = 0.26;
/** Everything stands still where it belongs from here on, line by line. */
export const landed = (share: number) => FLY + SCATTER + LINES * share;
/** The sway of the three sheets (px), one way and back, and its time (ms). */
const SWAY = [[5, 9], [-7, 5], [3, -6]] as const;
const SWAY_TIME = 1500;

export interface Glyph {
  atlas: HTMLCanvasElement;
  /** In the atlas, device px. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The letter's middle, from its corner, device px. */
  midX: number;
  midY: number;
  size: number;
}

interface Place {
  char: string;
  /** The letter's middle, px of the viewport. */
  x: number;
  y: number;
  font: string;
  size: number;
  colour: string;
}

interface Letter {
  char: string;
  sheet: number;
  x: number;
  y: number;
  /** When it leaves the picture. */
  leaves: number;
  /** Where it comes to hang, from its place. */
  dx: number;
  dy: number;
  chance: number;
  glyph: Glyph;
  /** Where it goes, once the text is known; or when it goes out. */
  to?: { place: number; x: number; y: number; glyph: Glyph; starts: number; bend: number; turns: number };
  out: number;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const outCubic = (x: number) => 1 - (1 - x) ** 3;
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);

/** Every glyph asked for, on one canvas. Call place() for all of them, then paint(). */
export class Atlas {
  readonly canvas = document.createElement("canvas");
  private readonly pen = this.canvas.getContext("2d")!;
  private readonly glyphs = new Map<string, Glyph>();
  private readonly jobs: { char: string; font: string; colour: string; x: number; baseline: number }[] = [];
  private readonly types = new Map<string, { ascent: number; descent: number }>();
  private readonly widths = new Map<string, number>();
  private x = 0;
  private y = 0;
  private row = 0;
  constructor(private readonly dpr: number, private readonly width = 2048) {}

  /** The ascent of a type as the browser lays it out: whole px. */
  metrics(font: string): { ascent: number; descent: number } {
    let type = this.types.get(font);
    if (!type) {
      this.pen.font = font;
      const { fontBoundingBoxAscent, fontBoundingBoxDescent } = this.pen.measureText("x");
      this.types.set(font, (type = { ascent: Math.round(fontBoundingBoxAscent), descent: Math.round(fontBoundingBoxDescent) }));
    }
    return type;
  }

  /** How wide a letter is by itself, px. */
  advance(char: string, font: string): number {
    const key = `${font} ${char}`;
    let width = this.widths.get(key);
    if (width === undefined) this.widths.set(key, (width = this.measure(char, font)));
    return width;
  }

  measure(text: string, font: string): number {
    this.pen.font = font;
    return this.pen.measureText(text).width;
  }

  place(char: string, font: string, size: number, colour: string): Glyph {
    const key = `${font} ${colour} ${char}`, known = this.glyphs.get(key);
    if (known) return known;
    const { dpr } = this, { ascent, descent } = this.metrics(font);
    const advance = this.advance(char, font), pad = Math.ceil(size * 0.25 * dpr);
    const width = Math.ceil(advance * dpr) + 2 * pad, height = Math.ceil((ascent + descent) * dpr) + 2;
    if (this.x + width > this.width) {
      this.x = 0;
      this.y += this.row;
      this.row = 0;
    }
    const baseline = Math.round(ascent * dpr) + 1;
    const glyph = { atlas: this.canvas, x: this.x, y: this.y, width, height, midX: pad + (advance * dpr) / 2, midY: baseline - size * MIDDLE * dpr, size };
    this.jobs.push({ char, font, colour, x: this.x + pad, baseline: this.y + baseline });
    this.x += width;
    this.row = Math.max(this.row, height);
    this.glyphs.set(key, glyph);
    return glyph;
  }

  paint(): void {
    this.canvas.width = this.width;
    this.canvas.height = this.y + this.row;
    for (const { char, font, colour, x, baseline } of this.jobs) {
      this.pen.font = font;
      this.pen.fillStyle = colour;
      this.pen.setTransform(this.dpr, 0, 0, this.dpr, x, baseline);
      this.pen.fillText(char, 0, 0);
    }
  }
}

/** The middle of a letter, over the baseline, as a share of the type's size. */
const MIDDLE = 0.35;

/** The letters of the page on screen inside `view`, in reading order, whole lines, at most about `most`. */
export class PageText {
  readonly places: Place[] = [];
  private readonly range = document.createRange();
  /** Where each was found, and its place as the browser gives it. */
  private readonly found: { node: Text; at: number; x: number; y: number }[] = [];
  private readonly types = new Map<Element, { font: string; size: number; colour: string; upper: boolean; tracking: number }>();
  constructor(page: HTMLElement, private readonly view: Box, private readonly most: number, private readonly atlas: Atlas) {
    this.visit(page);
    if (this.places.length >= most) {
      // No half lines: the last one comes with the rest of the page.
      const last = this.places.at(-1)!.y;
      while (this.places.length && Math.abs(this.places.at(-1)!.y - last) < 2) {
        this.places.pop();
        this.found.pop();
      }
    }
    this.sharpen();
  }

  /**
   * WebKit gives the box of a letter from the whole px before it: up to one px off, in the middle of a word.
   * But the letters of a line stand as far from each other as the type says, so where the line starts is
   * what agrees with all of their rounded boxes.
   */
  private sharpen(): void {
    const left = (i: number) => this.places[i].x - this.atlas.advance(this.places[i].char, this.places[i].font) / 2;
    const { length } = this.places;
    for (let from = 0, to = 0; from < length; from = to) {
      const { node, at: first, y } = this.found[from], { font } = this.places[from], { upper, tracking } = this.typeOf(node.parentElement!);
      for (to = from; to < length && this.found[to].node === node && this.found[to].y === y; to++);
      const indices = Array.from({ length: to - from }, (_, i) => from + i);
      if (indices.length < 3 || indices.some((i) => Math.abs(left(i) - Math.round(left(i))) > 0.01)) continue;
      const offsets = indices.map((i) => {
        const text = node.data.slice(first, this.found[i].at + this.places[i].char.length).replace(/\s+/g, " "), shown = upper ? text.toUpperCase() : text;
        return this.atlas.measure(shown, font) - this.atlas.advance(this.places[i].char, font) + tracking * ([...shown].length - 1);
      });
      const lows = indices.map((i, k) => left(i) - offsets[k]), start = (Math.max(...lows) + Math.min(...lows) + 1) / 2;
      indices.forEach((i, k) => (this.places[i].x += start + offsets[k] - left(i)));
    }
  }

  /** Has the text moved since it was measured? (Late styles, the reader's place put back later.) */
  get moved(): boolean {
    return [0, this.found.length - 1].some((i) => {
      if (!this.found[i]) return false;
      const by = this.shift(i);
      return !by || Math.abs(by.x) + Math.abs(by.y) > 0.5;
    });
  }

  /** How far a place has moved; null: it is not there any more. */
  shift(i: number): { x: number; y: number } | null {
    const { node, at, x, y } = this.found[i], now = node.isConnected ? this.measure(node, at) : null;
    return now && { x: now.x - x, y: now.y - y };
  }

  /** It is there now. */
  settle(i: number, by: { x: number; y: number }): void {
    for (const place of [this.places[i], this.found[i]]) {
      place.x += by.x;
      place.y += by.y;
    }
  }

  private visit(node: Node): void {
    if (this.places.length >= this.most) return;
    if (node instanceof Text) return this.read(node);
    if (!(node instanceof HTMLElement) || node.matches(FURNITURE)) return;
    const box = node.getBoundingClientRect(), { top, bottom } = this.view;
    if (!box.height || box.bottom <= top || box.top >= bottom) return;
    if (node.matches("nav.toc") && getComputedStyle(node).position === "sticky") return; // beside the text
    node.childNodes.forEach((child) => this.visit(child));
  }

  private read(node: Text): void {
    let at = 0;
    for (const char of node.data) {
      if (this.places.length >= this.most) return;
      if (char.trim()) {
        const place = this.measure(node, at);
        if (place) {
          this.places.push(place);
          this.found.push({ node, at, x: place.x, y: place.y });
        }
      }
      at += char.length;
    }
  }

  private measure(node: Text, at: number): Place | null {
    const char = String.fromCodePoint(node.data.codePointAt(at)!), { range, view } = this;
    range.setStart(node, at);
    range.setEnd(node, at + char.length);
    const box = range.getBoundingClientRect();
    if (!box.width || box.top < view.top || box.bottom > view.bottom || box.left < view.left || box.right > view.right) return null;
    const { font, size, colour, upper } = this.typeOf(node.parentElement!);
    const shown = upper ? char.toUpperCase() : char;
    // (From its left edge: kerning and tracking change the width of its box, not where the letter starts.)
    return { char: shown, x: box.left + this.atlas.advance(shown, font) / 2, y: box.top + this.atlas.metrics(font).ascent - size * MIDDLE, font, size, colour };
  }

  private typeOf(element: Element) {
    let type = this.types.get(element);
    if (!type) {
      const { fontStyle, fontWeight, fontSize, fontFamily, color, textTransform, letterSpacing } = getComputedStyle(element);
      type = { font: `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`, size: parseFloat(fontSize), colour: color, upper: textTransform === "uppercase", tracking: parseFloat(letterSpacing) || 0 };
      this.types.set(element, type);
    }
    return type;
  }
}
/** Not text to read: a button, what screen readers do not read. */
const FURNITURE = "button, .page-button, [aria-hidden='true'], script, style";

export class Letters {
  private readonly letters: Letter[] = [];
  private leaves = new Float32Array(0);
  private readonly chars: string;
  private readonly sheets: { canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D; sway: Animation | null; x: number; y: number }[];
  private readonly dpr = devicePixelRatio || 1;
  private readonly most = innerWidth < SMALL ? MOST.small : MOST.large;
  private text: PageText | null = null;
  private paper: PaperCut | null = null;
  private readonly atlases: Atlas[] = [];

  constructor(private readonly hold: SymbolHold, private readonly view: Box) {
    this.sheets = SWAY.map(() => {
      const canvas = document.createElement("canvas"), { left, top, right, bottom } = view;
      canvas.className = "passage__letters";
      canvas.width = Math.round((right - left) * this.dpr);
      canvas.height = Math.round((bottom - top) * this.dpr);
      Object.assign(canvas.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
      return { canvas, pen: canvas.getContext("2d")!, sway: null, x: 0, y: 0 };
    });

    this.chars = hold.letters();
  }

  /** Every letter of the picture where it is. Apart from the constructor: each is a frame's work on a slow phone. */
  gather(): void {
    const { hold, chars } = this;
    const { picture, cols, cell, line, font } = hold, box = picture.getBoundingClientRect();
    const style = getComputedStyle(picture), type = `${style.fontWeight} ${font}px ${style.fontFamily}`;
    this.leaves = new Float32Array(chars.length);
    const lit: number[] = [];
    for (let i = 0; i < chars.length; i++) if (chars[i] !== " ") lit.push(i);
    // The wave runs from the outermost letters to the middle of the picture.
    const at = (i: number) => ({ x: box.left + ((i % cols) + 0.5) * cell, y: box.top + (Math.floor(i / cols) + 0.5) * line });
    const middle = lit.reduce((sum, i) => ({ x: sum.x + at(i).x / lit.length, y: sum.y + at(i).y / lit.length }), { x: 0, y: 0 });
    const far = Math.max(1, ...lit.map((i) => Math.hypot(at(i).x - middle.x, at(i).y - middle.y)));
    const share = this.most / Math.max(1, lit.length);
    const atlas = this.atlas(), { ascent, descent } = atlas.metrics(type);
    const drop = (line - ascent - descent) / 2 + ascent - font * MIDDLE - line / 2;
    for (let i = 0; i < chars.length; i++) {
      const col = i % cols, row = Math.floor(i / cols), { x, y } = at(i), away = Math.hypot(x - middle.x, y - middle.y);
      this.leaves[i] = WAVE * (1 - Math.min(1, away / far)) + JITTER * cellHash(col, row, 1);
      if (chars[i] === " " || cellHash(col, row, 2) >= share) continue;
      const chance = cellHash(col, row, 3), push = 16 + 56 * cellHash(col, row, 4);
      this.letters.push({
        char: chars[i], sheet: Math.floor(chance * SWAY.length), x, y: y + drop, leaves: this.leaves[i],
        // Outwards, and down more than up.
        dx: ((x - middle.x) / far) * push + (chance - 0.5) * 16, dy: ((y - middle.y) / far) * push * 0.6 + 10 + 26 * cellHash(col, row, 5),
        chance, glyph: atlas.place(chars[i], type, font, style.color), out: Infinity,
      });
    }
    atlas.paint();
  }

  private atlas(): Atlas {
    const atlas = new Atlas(this.dpr);
    this.atlases.push(atlas);
    return atlas;
  }

  get elements(): HTMLCanvasElement[] {
    return this.sheets.map(({ canvas }) => canvas);
  }

  /** Gives the memory back now: Safari may keep a canvas for long after nobody has it. */
  destroy(): void {
    for (const { canvas } of [...this.sheets, ...this.atlases]) canvas.width = canvas.height = 0;
  }

  /** The picture without the letters that have left it by `time`. */
  drawPicture(time: number, seconds: number): void {
    this.hold.draw(seconds, (cell) => this.leaves[cell] <= time);
  }

  /** The letters hang: the browser sways them by itself from here on. */
  sway(): void {
    this.sheets.forEach((sheet, i) => {
      if (sheet.sway) return;
      const [x, y] = SWAY[i];
      sheet.sway = sheet.canvas.animate?.([{ transform: "none" }, { transform: `translate(${x}px, ${y}px)` }], { duration: SWAY_TIME, easing: "ease-in-out", direction: "alternate", iterations: Infinity }) ?? null;
    });
  }

  /** The sway stops where it is; the letters keep what it has moved them by. */
  still(): void {
    for (const sheet of this.sheets) {
      if (!sheet.sway) continue;
      const { e, f } = new DOMMatrixReadOnly(getComputedStyle(sheet.canvas).transform);
      sheet.sway.cancel();
      sheet.sway = null;
      sheet.x += e;
      sheet.y += f;
    }
  }

  /** The text is there: every place in it calls a letter, the same one where there is one left. They still hang: settle() is another frame's work. */
  find(page: HTMLElement): void {
    const atlas = this.atlas();
    const text = (this.text = new PageText(page, this.view, Math.min(this.most, this.letters.length), atlas));
    const free = new Map<string, Letter[]>();
    // From the top down, both: the upper letters go to the upper lines.
    for (const letter of [...this.letters].sort((a, b) => b.y - a.y || b.x - a.x)) {
      letter.to = undefined;
      letter.out = EXCESS * letter.chance;
      const same = free.get(letter.char);
      if (same) same.push(letter);
      else free.set(letter.char, [letter]);
    }
    const { top, bottom } = this.view;
    const send = (i: number, letter: Letter) => {
      const place = text.places[i], share = (place.y - top) / (bottom - top);
      letter.out = Infinity;
      letter.to = {
        place: i, x: place.x, y: place.y, glyph: atlas.place(place.char, place.font, place.size, place.colour),
        starts: LINES * share + SCATTER * letter.chance, bend: (letter.chance - 0.5) * 60, turns: 0.3 + 0.25 * letter.chance,
      };
    };
    const orphans: number[] = [];
    text.places.forEach(({ char }, i) => {
      const letter = free.get(char)?.pop();
      if (letter) send(i, letter);
      else orphans.push(i);
    });
    const rest = this.letters.filter((letter) => !letter.to).sort((a, b) => a.y - b.y);
    // (The same letter in the other case, or else any: it turns into the right one on the way.)
    for (const i of orphans) {
      const char = text.places[i].char.toLowerCase();
      const [letter] = rest.splice(Math.max(0, rest.findIndex((letter) => letter.char.toLowerCase() === char)), 1);
      if (letter) send(i, letter);
    }
  }

  /** They set off for the places found. To be drawn in the same frame: the sheets are empty. */
  settle(): void {
    this.atlases.at(-1)!.paint();
    this.still();
    // (Nothing sways from here on: they are all drawn on one sheet, and go with the paper under it.)
    for (const { canvas, pen } of this.sheets) pen.clearRect(0, 0, canvas.width, canvas.height);
    this.paper = new PaperCut(this.sheets[0].pen, this.dpr, this.view.left, this.view.top);
  }

  /** If the text has moved meanwhile, the letters go where it is now. False: it had not. */
  follow(): boolean {
    const { text } = this;
    if (!text?.moved) return false;
    for (const letter of this.letters) {
      if (!letter.to) continue;
      const by = text.shift(letter.to.place);
      if (!by) {
        letter.out = 0;
        continue;
      }
      text.settle(letter.to.place, by);
      letter.to.x += by.x;
      letter.to.y += by.y;
    }
    return true;
  }

  /**
   * The letters at `time` since they began to leave the picture, `since` since they know where to go
   * (negative: not yet). `opening`: the front of the paper over the page, and its band: a letter in a cell
   * that is open already would be there twice. `back`: how much of the sway is left, on the way back into
   * the picture.
   */
  draw(time: number, since: number, opening?: { front: number; band: number }, back = 1): void {
    const { dpr, view, paper } = this, clear = opening ? opening.front - opening.band : -Infinity;
    for (const { canvas, pen } of paper ? [this.sheets[0]] : this.sheets) pen.clearRect(0, 0, canvas.width, canvas.height);
    for (const letter of this.letters) {
      if (letter.leaves > time || since > letter.out) continue;
      const { x: swayX, y: swayY } = this.sheets[letter.sheet], { pen } = this.sheets[paper ? 0 : letter.sheet];
      const loose = outCubic(clamp01((time - letter.leaves) / LOOSEN));
      let x = letter.x + letter.dx * loose + swayX * back, y = letter.y + letter.dy * loose + swayY * back;
      let { glyph } = letter, scale = 1, still = false;
      const { to } = letter;
      if (to && since > to.starts) {
        const way = clamp01((since - to.starts) / FLY), done = inOut(way), bend = Math.sin(Math.PI * done) * to.bend;
        still = way === 1;
        if (still && to.y + to.glyph.size < clear) continue;
        const size = glyph.size + (to.glyph.size - glyph.size) * done;
        x += (to.x - x) * done + bend * 0.4;
        y += (to.y - y) * done + bend;
        if (done > to.turns) glyph = to.glyph;
        scale = size / glyph.size;
      }
      let left = (x - view.left) * dpr - glyph.midX * scale, up = (y - view.top) * dpr - glyph.midY * scale;
      if (still) {
        left = Math.round(left);
        up = Math.round(up);
      }
      pen.drawImage(glyph.atlas, glyph.x, glyph.y, glyph.width, glyph.height, left, up, glyph.width * scale, glyph.height * scale);
    }
    if (opening) paper?.cut(opening.front, opening.band);
  }
}
