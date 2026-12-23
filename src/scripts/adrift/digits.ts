// The three digits on the open sea: 404, written with letters as the manifestos' symbols are. Each floats by
// itself: it rises and sinks with the waves, rocks a little, sits in the water up to its foot and is mirrored
// there in broken strips. In the lighthouse's light it is solid, with its letters cut out.
//
// A digit is a picture of letters. As it lies on the water it is put together a strip at a time, ten times a
// second (it never moves a pixel faster), and copied whole in between. Only letters on the move are placed one by one:
// those that come out of the water at the start, and those a passing boat pushes aside (wake.ts); such a
// letter leaves the picture, and is put back in it when it is home. They can be more than a thousand, so they
// are written into one bitmap; and the mirror images, made of many thin strips, change as often as the waves.
import { bayer } from "../hub/harbour/dither";
import { hash2 } from "../hub/harbour/art/noise";
import { covers, polygon, type Mask } from "../hub/harbour/art/raster";
import { packed } from "../hub/harbour/layers";
import { Atlas } from "../manifest/letters";
import { penOf, surface, tint } from "./art";
import { DIGIT, type Place } from "./layout";
import { LIT } from "./light";

/** Outlines in shares of the digit's height, holes after the shape. */
type Outline = readonly (readonly [number, number])[];
const FOUR: readonly Outline[] = [
  [[0.36, 0], [0.63, 0], [0.63, 0.57], [0.74, 0.57], [0.74, 0.77], [0.63, 0.77], [0.63, 1], [0.4, 1], [0.4, 0.77], [0, 0.77], [0, 0.6]],
  [[0.4, 0.27], [0.4, 0.57], [0.2, 0.57]],
];
/** A rounded box, `inset` in from the digit's own. */
const round = (inset: number): Outline => Array.from({ length: 64 }, (_, i) => {
  const a = (i / 64) * Math.PI * 2, bend = (v: number) => Math.sign(v) * Math.abs(v) ** 0.62;
  return [DIGIT.width / 2 + bend(Math.cos(a)) * (DIGIT.width / 2 - inset), 0.5 + bend(Math.sin(a)) * (0.5 - inset * 0.95)] as const;
});
const ZERO: readonly Outline[] = [round(0), round(0.225)];

/** The type (CSS px): a share of the digits' height, within bounds; and never fewer dots than a letter needs (art px). */
const TYPE = { share: 1 / 30, least: 7.5, most: 11, dots: 10 } as const;
/** Bare water round the letters (CSS px). */
const HALO = 3;
/** Seconds: a letter's way out of the water; the first and the last to start. */
const RISE = 0.34, STARTS = 0.36;
export const FORMED = RISE + STARTS;
/** How far beside its place a letter comes out of the water, from side to side (CSS px). */
const ASIDE = 70;
/** Pictures a second: of a digit on the waves; of its mirror image, as many as the sea's. */
const POSES = 10, SHIMMER = 5;
/** A pushed letter: the pull home (1/s²), the water's drag (1/s), and how far it can go (CSS px). */
const PULL = 70, DRAG = 9, FURTHEST = 13;
/** How dark a pixel of a letter must be to be ink: 1-bit, as the rest of the picture. Less in small letters, whose strokes are a pixel wide. */
const DARK = { small: 88, large: 150, from: 13 } as const;

interface Cell {
  /** The letter's corner in the digit. */
  x: number;
  y: number;
  letter: number;
  /** When it comes out of the water. */
  starts: number;
  /** Off its place, and its speed. */
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  loose: boolean;
}

interface Digit {
  left: number;
  width: number;
  cells: Cell[];
  /** From the top: where each row of letters begins, where it has some, and when all of it is out of the water and in its place. */
  rows: { y: number; home: number; runs: { x: number; w: number }[] }[];
  /** The same in as few rectangles as there are, for when all of them are home. */
  blocks: { x: number; y: number; w: number; h: number }[];
  /** The letters that are home. While they come it is shown from the first row that is whole, down. */
  picture: HTMLCanvasElement;
  /** Its solid shape, at each step of the light. */
  lit: HTMLCanvasElement[];
  /** It as it lies on the water: the letters, the light on it; and what it was made for. */
  posed: { ink: HTMLCanvasElement; made: string };
  /** Letters have left the picture, or come back, so many times. */
  changes: number;
  /** Its image in the water, among the waves, and what it was made for. */
  mirror: { ink: HTMLCanvasElement; made: string };
  /** The letters on the move, and the rows they take; made when the first one is. */
  loose: { canvas: HTMLCanvasElement; image: ImageData; pixels: Uint32Array; from: number; to: number } | null;
  phase: number;
}

const outCubic = (x: number) => 1 - (1 - x) ** 3;

export class Digits {
  private readonly digits: Digit[] = [];
  private readonly tiles: HTMLCanvasElement;
  /** The same, to be written into a bitmap: ink or not. */
  private readonly dots: Uint8Array;
  /** A letter's cell. */
  private readonly cell: { width: number; height: number };
  private readonly chars: string[];
  private readonly pad: number;
  private readonly height: number;
  private readonly foot: number;
  private readonly unit: number;
  private moving = false;

  /** The digits, made in short steps (a generator). `family`: the letters' type; `text`: what they say; `formed`: all home from the start. */
  static *make(place: Place, family: string, text: string, ink: string, formed: boolean): Generator<void, Digits, void> {
    const made = new Digits(place, family, text, ink, formed), { left, height } = place.digits;
    for (const [i, outlines] of [FOUR, ZERO, FOUR].entries()) {
      yield;
      made.digits.push(yield* made.build(outlines, left + Math.round(i * height * (DIGIT.width + DIGIT.gap)), i, text));
    }
    return made;
  }

  private constructor(place: Place, family: string, text: string, private ink: string, private formed: boolean) {
    const { digits: box, unit } = place, { height } = box;
    this.unit = unit;
    this.height = height;
    this.foot = box.foot;
    const size = Math.max(TYPE.dots, Math.round(Math.max(TYPE.least, Math.min(TYPE.most, height * unit * TYPE.share)) / unit));
    this.chars = [...new Set(text)];
    ({ tiles: this.tiles, dots: this.dots, cell: this.cell } = writeTiles(this.chars, `700 ${size}px ${family}`, size, ink));
    this.pad = Math.ceil(HALO / unit);
  }

  private *build(outlines: readonly Outline[], left: number, index: number, text: string): Generator<void, Digit, void> {
    const { height, cell, pad, ink, chars } = this, width = Math.round(height * DIGIT.width);
    const [shape, ...holes] = outlines.map((outline): Mask => polygon(outline.map(([x, y]) => ({ x: x * height, y: y * height }))));
    const bits = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) if (covers(shape, x, y) && !holes.some((hole) => covers(hole, x, y))) bits[y * width + x] = 1;
      if (y % 48 === 47) yield;
    }
    const inside = (x: number, y: number) => x >= 0 && x < width && bits[y * width + x] === 1;
    yield;
    const canvas = () => surface(width + pad * 2, height + pad * 2), solid = packed(ink);
    // The shape as each step of the light leaves it, up to all of it.
    const lit: HTMLCanvasElement[] = [];
    for (const level of LIT) {
      const picture = canvas(), image = new ImageData(width, height), pixels = new Uint32Array(image.data.buffer);
      for (let y = 0, i = 0; y < height; y++) {
        for (let x = 0; x < width; x++, i++) if (bits[i] && (level === 1 || bayer(left + x, y) < level * 64)) pixels[i] = solid;
        if (y % 96 === 95) yield;
      }
      penOf(picture).putImageData(image, pad, pad);
      lit.push(picture);
      yield;
    }

    const cols = Math.floor(width / cell.width), rows = Math.floor(height / cell.height);
    const x0 = Math.round((width - cols * cell.width) / 2), y0 = Math.round((height - rows * cell.height) / 2);
    const cells: Cell[] = [], digit: Digit = {
      left, width, cells, rows: [], blocks: [], picture: canvas(), lit, loose: null, phase: index * 2.3,
      posed: { ink: surface(width + pad * 2, height + pad * 2 + this.room * 2), made: "" },
      changes: 0,
      mirror: { ink: surface(width + pad * 2 + this.sway * 2, this.deep + 4), made: "" },
    };
    for (let row = 0; row < rows; row++) {
      let last = 0;
      const runs: { x: number; w: number }[] = [];
      for (let col = 0; col < cols; col++) {
        const x = x0 + col * cell.width, y = y0 + row * cell.height;
        let within = 0;
        for (const i of [0.15, 0.5, 0.85]) for (const j of [0.2, 0.5, 0.8]) if (inside(Math.floor(x + i * cell.width), Math.floor(y + j * cell.height))) within++;
        if (within < 6) continue;
        // (Every row starts elsewhere in the text: no letter stands over itself.)
        const letter = chars.indexOf(text[(index * 7 + row * 7 + col) % text.length]);
        const chance = hash2(col, row, 40 + index);
        const one: Cell = { x: x + pad, y: y + pad, letter, starts: STARTS * (0.55 * ((rows - row) / rows) + 0.3 * chance + 0.15 * (index / 2)), dx: 0, dy: 0, vx: 0, vy: 0, loose: false };
        cells.push(one);
        this.put(digit, one);
        last = Math.max(last, one.starts);
        const run = runs[runs.length - 1];
        if (run && run.x + run.w === one.x) run.w += cell.width;
        else runs.push({ x: one.x, w: cell.width });
      }
      digit.rows.push({ y: y0 + row * cell.height + pad, home: last + RISE, runs });
      for (const { x, w } of runs) {
        const y = y0 + row * cell.height + pad, above = digit.blocks.find((block) => block.x === x && block.w === w && block.y + block.h === y);
        if (above) above.h += cell.height;
        else digit.blocks.push({ x, y, w, h: cell.height });
      }
      if (row % 4 === 3) yield;
    }
    return digit;
  }

  private put(digit: Digit, c: Cell): void {
    const { cell, tiles } = this;
    digit.changes++;
    penOf(digit.picture).drawImage(tiles, c.letter * cell.width, 0, cell.width, cell.height, c.x, c.y, cell.width, cell.height);
    c.loose = false;
    c.dx = c.dy = c.vx = c.vy = 0;
  }

  private take(digit: Digit, c: Cell): void {
    digit.changes++;
    penOf(digit.picture).clearRect(c.x, c.y, this.cell.width, this.cell.height);
    c.loose = this.moving = true;
  }

  /** Something still has a way to go. */
  get busy(): boolean {
    return this.moving || !this.formed;
  }

  /** All the letters home, now. */
  settle(): void {
    for (const digit of this.digits) {
      for (const c of digit.cells) if (c.loose) this.put(digit, c);
      digit.mirror.made = "";
    }
    this.formed = true;
    this.moving = false;
  }

  recolour(ink: string): void {
    this.ink = ink;
    tint(this.tiles, ink);
    for (const { picture, lit, mirror, posed } of this.digits) for (const canvas of [picture, mirror.ink, posed.ink, ...lit]) tint(canvas, ink);
  }

  /** How deep the mirror image goes, and how far it sways to a side at most (art px). */
  private get deep(): number {
    return Math.ceil(this.height * 0.42);
  }
  private get sway(): number {
    return Math.ceil(7 / this.unit);
  }

  /** How far a digit goes up or down at most, its lean included (art px). */
  private get room(): number {
    return Math.ceil(Math.min(6 / this.unit, this.height * 0.03) * 1.8) + 1;
  }

  /** How a digit lies on the water at a time: up or down, and by how much more at each px from its middle. */
  private pose({ phase, width }: Digit, at: number): { dy: number; lean: number } {
    const time = Math.floor(at * POSES + phase) / POSES;
    const swing = Math.min(6 / this.unit, this.height * 0.03);
    return { dy: (Math.sin(time * 1.05 + phase) * 0.7 + Math.sin(time * 0.63 + phase * 1.7) * 0.3) * swing, lean: (Math.sin(time * 0.8 + phase * 1.3) * swing * 0.7) / (width / 2) };
  }

  /** Where the water stands at a column. */
  private water(x: number, time: number): number {
    return this.foot + Math.round((Math.sin((x * this.unit) / 17 + time * 1.7) * 1.4) / this.unit);
  }

  /** The digits' box as it is at most, letters astray and all: rows and columns of the stage. */
  get reach(): { left: number; top: number; right: number; bottom: number } {
    const { digits, height, foot, unit } = this, last = digits[digits.length - 1], swing = Math.min(6 / unit, height * 0.03) * 1.7;
    return { left: digits[0].left, right: last.left + last.width, top: foot - height * (1 - DIGIT.sunk) - swing, bottom: foot };
  }

  /** The columns a digit takes. */
  span(i: number): { left: number; right: number } {
    const { left, width } = this.digits[i];
    return { left, right: left + width };
  }

  /**
   * A boat goes by from one point to another, `seconds` apart: the letters near its way are pushed aside.
   * `radius`: how far its wake is felt.
   */
  push(from: { x: number; y: number }, to: { x: number; y: number }, radius: number, seconds: number, time: number): void {
    if (!this.formed) return;
    const mx = to.x - from.x, my = to.y - from.y, way = Math.hypot(mx, my);
    if (way < 0.01) return;
    const speed = Math.min(1, (way * this.unit) / Math.max(seconds, 1 / 120) / 500), { cell } = this;
    for (const digit of this.digits) {
      if (Math.min(from.x, to.x) - radius > digit.left + digit.width || Math.max(from.x, to.x) + radius < digit.left) continue;
      const { dy, lean } = this.pose(digit, time), top = this.top + dy;
      for (const c of digit.cells) {
        const x = digit.left - this.pad + c.x + cell.width / 2, y = top - this.pad + c.y + cell.height / 2 + lean * (x - digit.left - digit.width / 2);
        const t = Math.max(0, Math.min(1, ((x - from.x) * mx + (y - from.y) * my) / (way * way)));
        const ox = x - from.x - mx * t, oy = y - from.y - my * t, away = Math.hypot(ox, oy);
        if (away > radius) continue;
        const force = ((1 - away / radius) ** 1.5 * (0.35 + 0.65 * speed) * 300) / this.unit * Math.min(1, seconds * 24);
        // Aside, and a little along with it. (Just on its way: to one side or the other.)
        const side = away > 0.5 ? 1 / away : 0, off = hash2(c.x, c.y, 61) - 0.5;
        if (!c.loose) this.take(digit, c);
        c.vx += force * (ox * side + (mx / way) * 0.4 + off * 0.5);
        c.vy += force * (oy * side + (my / way) * 0.4 + off * 0.3);
      }
    }
  }

  private get top(): number {
    return this.foot - Math.round(this.height * (1 - DIGIT.sunk));
  }

  /** The letters' own way on; `since`: seconds from the start of their coming. */
  step(seconds: number, since: number): void {
    if (!this.formed) return since >= FORMED ? this.settle() : undefined;
    if (!this.moving) return;
    const furthest = FURTHEST / this.unit;
    let moving = false;
    for (const digit of this.digits) {
      for (const c of digit.cells) {
        if (!c.loose) continue;
        const drag = Math.exp(-DRAG * seconds);
        c.vx = (c.vx - c.dx * PULL * seconds) * drag;
        c.vy = (c.vy - c.dy * PULL * seconds) * drag;
        c.dx += c.vx * seconds;
        c.dy += c.vy * seconds;
        const far = Math.hypot(c.dx, c.dy);
        if (far > furthest) {
          c.dx *= furthest / far;
          c.dy *= furthest / far;
        }
        if (far * this.unit < 0.4 && Math.hypot(c.vx, c.vy) * this.unit < 4) this.put(digit, c);
        else moving = true;
      }
    }
    this.moving = moving;
  }

  /** One digit on the canvas, its mirror image first. `light`: how much falls on it at a column (0 … LIT.length). */
  draw(context: CanvasRenderingContext2D, index: number, time: number, since: number, light: (x: number) => number): void {
    const digit = this.digits[index], { pad, cell, height, top } = this;
    const { left, width, picture, lit, phase } = digit, from = this.wholeFrom(digit, since), { dy, lean } = this.pose(digit, time);
    if (height < 4) return;
    this.mirror(context, digit, from, dy, time, light(left + width / 2));
    // Strips two letters wide, each at its own height on the wave; those at the same one in a single copy.
    const wide = cell.width * 2, at = (x: number) => top - pad + Math.round(dy + lean * (x - pad - width / 2));
    const strips: { x: number; w: number; y: number; h: number; step: number }[] = [];
    for (let x = 0; x < picture.width; x += wide) {
      const middle = x + wide / 2, y = at(middle), w = Math.min(wide, picture.width - x), step = light(left - pad + middle), before = strips[strips.length - 1];
      if (before?.y === y && before.step === step) before.w += w;
      else strips.push({ x, w, y, h: 0, step });
    }
    const still = Math.floor(time * POSES + phase) / POSES;
    for (const strip of strips) strip.h = Math.max(0, Math.min(picture.height, this.water(left - pad + strip.x + strip.w / 2, still) - strip.y));
    const { posed, changes } = digit, { room } = this, lift = top - pad - room;
    const made = `${from} ${changes} ${this.formed} ${strips.map(({ x, y, h, step }) => `${x},${y},${h},${step}`).join(" ")}`;
    if (posed.made !== made) {
      posed.made = made;
      const ink = penOf(posed.ink), copy = (source: (step: number) => HTMLCanvasElement | undefined) => {
        for (const { x, w, y, h, step } of strips) {
          const image = source(step);
          if (image && h > from) ink.drawImage(image, x, from, w, h - from, x, y + from - lift, w, h - from);
        }
      };
      ink.clearRect(0, 0, posed.ink.width, posed.ink.height);
      if (this.formed) copy((step) => lit[step - 1]);
      // On the lit shape the letters are cut out; elsewhere they are ink. (And only laid on: it costs far less.)
      copy((step) => (step && this.formed ? undefined : picture));
      ink.globalCompositeOperation = "xor";
      copy((step) => (step && this.formed ? picture : undefined));
      ink.globalCompositeOperation = "source-over";
    }
    // The water it hides goes, where there are letters. (Rectangles: a shape taken off costs many times as much.)
    const bare = (x: number, row: number, w: number, h: number) => {
      const middle = x + w / 2, y = at(middle) + row - pad, high = Math.min(h + pad * 2, this.water(left - pad + middle, still) - y);
      if (high > 0) context.clearRect(left - pad * 2 + x, y, w + pad * 2, high);
    };
    if (this.formed) for (const { x, y, w, h } of digit.blocks) bare(x, y, w, h);
    else for (const { y, runs } of digit.rows) if (y >= from) for (const { x, w } of runs) bare(x, y, w, cell.height);
    context.drawImage(posed.ink, left - pad, lift);
    context.globalCompositeOperation = "xor";
    if (this.busy) this.drawLoose(context, digit, from, (c) => at((Math.floor((c.x + cell.width / 2) / wide) + 0.5) * wide), since, time);
    context.globalCompositeOperation = "source-over";
  }

  /** Where a digit's picture is whole from, down (its px): everywhere, but for the letters' coming. */
  private wholeFrom({ rows, picture }: Digit, since: number): number {
    if (this.formed) return 0;
    let i = rows.length;
    while (i > 0 && rows[i - 1].home <= since) i--;
    return i === rows.length ? picture.height : rows[i].y;
  }

  /** The letters on the move, in one bitmap: those astray, or at the start those above `whole`. `base`: the row their digit's picture starts at, where they are. */
  private drawLoose(context: CanvasRenderingContext2D, digit: Digit, whole: number, base: (c: Cell) => number, since: number, time: number): void {
    const { cell, dots, foot, unit, pad, chars } = this, margin = Math.ceil((ASIDE / 2 + FURTHEST) / unit), across = chars.length * cell.width;
    const moves = this.formed ? (c: Cell) => c.loose : (c: Cell) => c.y < whole;
    if (!digit.cells.some(moves)) return;
    if (!digit.loose) {
      const canvas = surface(digit.picture.width + margin * 2, digit.picture.height + margin * 2), image = new ImageData(canvas.width, canvas.height);
      digit.loose = { canvas, image, pixels: new Uint32Array(image.data.buffer), from: 0, to: 0 };
    }
    const { canvas, image, pixels } = digit.loose, { width, height } = canvas, left = digit.left - pad - margin, top = this.top - pad - margin, ink = packed(this.ink);
    const { from: old, to: oldEnd } = digit.loose;
    pixels.fill(0, old * width, oldEnd * width);
    let first = height, end = 0;
    for (const c of digit.cells) {
      if (!moves(c)) continue;
      let x = digit.left - pad + c.x + c.dx, y = base(c) + c.y + c.dy;
      if (!this.formed) {
        const way = Math.min(1, (since - c.starts) / RISE);
        if (way <= 0) continue;
        // Out of the water a little beside its place, and up to it.
        const short = 1 - outCubic(way);
        x += (hash2(c.x, c.y, 71) - 0.5) * (ASIDE / unit) * short;
        y += (foot + 6 / unit - y) * short;
      }
      const col = Math.round(x) - left, row = Math.round(y) - top, h = Math.min(cell.height, this.water(Math.round(x), time) - Math.round(y), height - row);
      if (col < 0 || col + cell.width > width || h <= 0) continue;
      first = Math.min(first, Math.max(0, row));
      end = Math.max(end, row + h);
      for (let j = Math.max(0, -row); j < h; j++) {
        const from = j * across + c.letter * cell.width, to = (row + j) * width + col;
        for (let i = 0; i < cell.width; i++) if (dots[from + i]) pixels[to + i] = ink;
      }
    }
    // (The rows of the last time too: they are bare now.)
    const from = Math.min(first, oldEnd > old ? old : first), to = Math.max(end, oldEnd);
    if (to > from) penOf(canvas).putImageData(image, 0, 0, 0, from, width, to - from);
    if (end > first) context.drawImage(canvas, 0, first, width, end - first, left, top + first, width, end - first);
    Object.assign(digit.loose, { from: Math.min(first, end), to: end });
  }

  /** The digit in the water: thin strips of it upside down, each swaying by itself, fewer and fewer away from it. */
  private mirror(context: CanvasRenderingContext2D, { left, picture, lit, phase, mirror }: Digit, whole: number, dy: number, time: number, step: number): void {
    const { pad, foot, top, unit, deep, sway } = this, moment = Math.floor(time * SHIMMER + phase);
    // (While the letters come, a few rows at a time.)
    const rows = this.cell.height * 4, first = Math.min(picture.height, Math.ceil(whole / rows) * rows), made = `${moment} ${step} ${first}`;
    if (mirror.made !== made) {
      mirror.made = made;
      const thick = Math.max(2, Math.round(2 / unit)), above = foot - (top + dy) + pad, at = moment / SHIMMER;
      const strips: { from: number; x: number; y: number }[] = [];
      for (let k = 0, y = Math.round(3 / unit); y < deep; k++, y += thick) {
        const far = y / deep;
        if (Math.sin(k * 1.9 + at * 1.3 + phase) * 0.5 + 0.5 < far * 0.95 + 0.08) continue;
        const aside = Math.sin(k * 0.55 - at * 2.1 + phase) * (1 + far * 4) + (hash2(k, 3, 9) - 0.5) * 3 * far;
        const from = Math.round(above - y * 1.25);
        if (from >= first && from + thick < picture.height) strips.push({ from, x: sway + Math.round(aside / unit), y });
      }
      const pen = penOf(mirror.ink), copy = (source: HTMLCanvasElement) => {
        for (const { from, x, y } of strips) pen.drawImage(source, 0, from, picture.width, thick, x, y, picture.width, thick);
      };
      pen.clearRect(0, 0, mirror.ink.width, mirror.ink.height);
      if (step && this.formed) copy(lit[step - 1]);
      if (step && this.formed) pen.globalCompositeOperation = "xor";
      copy(picture);
      pen.globalCompositeOperation = "source-over";
    }
    context.drawImage(mirror.ink, left - pad - sway, foot);
  }

  /** Gives the memory back now (Safari may keep a canvas for long). */
  destroy(): void {
    this.tiles.width = 0;
    for (const { picture, lit, mirror, posed, loose } of this.digits) {
      for (const canvas of [picture, mirror.ink, posed.ink, ...(loose ? [loose.canvas] : []), ...lit]) canvas.width = 0;
    }
  }
}

/** The letters side by side, each in a cell of whole pixels, ink or nothing. */
function writeTiles(chars: string[], font: string, size: number, ink: string): { tiles: HTMLCanvasElement; dots: Uint8Array; cell: { width: number; height: number } } {
  const atlas = new Atlas(1), glyphs = chars.map((char) => atlas.place(char, font, size, ink));
  const cell = { width: Math.max(3, Math.round(atlas.advance("0", font))), height: size + 1 };
  atlas.paint();
  const tiles = surface(cell.width * chars.length, cell.height), pen = penOf(tiles);
  glyphs.forEach((g, i) => {
    pen.save();
    pen.beginPath();
    pen.rect(i * cell.width, 0, cell.width, cell.height);
    pen.clip();
    pen.drawImage(g.atlas, g.x, g.y, g.width, g.height, Math.round((i + 0.5) * cell.width - g.midX), Math.round(cell.height / 2 - g.midY), g.width, g.height);
    pen.restore();
  });
  const image = pen.getImageData(0, 0, tiles.width, tiles.height);
  const dark = size < DARK.from ? DARK.small : DARK.large;
  const dots = new Uint8Array(tiles.width * tiles.height);
  for (let i = 0; i < dots.length; i++) {
    dots[i] = image.data[i * 4 + 3] >= dark ? 1 : 0;
    image.data[i * 4 + 3] = dots[i] * 255;
  }
  pen.putImageData(image, 0, 0);
  // (Pixels that were nearly clear have lost their colour on the way.)
  tint(tiles, ink);
  return { tiles, dots, cell };
}
