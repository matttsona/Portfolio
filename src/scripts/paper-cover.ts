// Paper over a part of the page, its edge dithered: what is under it goes, or comes back, cell by cell in
// the order of the 4×4 Bayer thresholds, along a front. About hides the page with it (about-dither.ts), a
// long jump the text it leaves and the text it lands on (manifest/jump.ts), the way from one
// page to another the one that goes and the one that comes (manifest/passage.ts).
//
// Behind the front the paper is whole; over a band past it, less and less is left; past the band nothing.
// A cell of threshold v shows once the front is (v + ½)/16 of the band behind it: between the lines for
// v = j - 1 and v = j, the cells of threshold ≥ j are still covered. So the paper is 16 strips along the
// front: a solid one behind it, then 15 filled with the Bayer tile of the cells still covered. The tiles
// start at the viewport's origin, so the cells stay in place while the front sweeps over them.
// The page's grain (global.css) lies on top of all of it, on the same pixels as the page's own: between
// the cells of the band it falls on itself.
// (A CSS mask on main does the same with 31 composited layers; it cost 200–350ms a frame in software
// rendering, where this costs nothing measurable. See the Task 11 report.)
import { BAYER4 } from "./manifest/symbol/render";

/** One Bayer cell, in CSS px: the grain of the site's 1-bit pictures, readable as dithering. */
const CELL = 3;
const TILE = 4 * CELL;
const LEVELS = 16;
const NS = "http://www.w3.org/2000/svg";

export type Corners = readonly (readonly [x: number, y: number])[];
/** The strip between two distances past the front, as the corners of a polygon (viewport px). From -Infinity: all that is behind. */
export type Strip = (from: number, to: number) => Corners;

/** A front's way across a box, in px of the viewport: from its bottom up (1), or from its top down (-1). */
export type Sweep = 1 | -1;
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Where a strip of the band ends, in px past the front. */
const line = (band: number, level: number) => (band * (level + 0.5)) / LEVELS;

let covers = 0;

/** The cells of threshold ≥ level, as a path in one tile. */
function covered(level: number): string {
  let cells = "";
  BAYER4.forEach((row, y) => row.forEach((threshold, x) => {
    if (threshold >= level) cells += `M${x * CELL} ${y * CELL}h${CELL}v${CELL}h-${CELL}z`;
  }));
  return cells;
}

export class PaperCover {
  /** The layer, over the whole viewport: put it where it stacks right, in no transformed ancestor. */
  readonly element = document.createElement("div");
  private readonly grain = document.createElement("div");
  private readonly strips: SVGPolygonElement[] = [];

  constructor(className = "") {
    const id = `paper-cover-${++covers}`;
    this.element.className = `paper-cover ${className}`.trim();
    this.element.setAttribute("aria-hidden", "true");
    this.grain.className = "paper-cover__grain";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "paper-cover__cells");
    const defs = document.createElementNS(NS, "defs");
    for (let level = 0; level < LEVELS; level++) {
      const strip = document.createElementNS(NS, "polygon");
      if (level === 0) {
        strip.setAttribute("fill", "currentColor");
      } else {
        const pattern = document.createElementNS(NS, "pattern");
        pattern.id = `${id}-${level}`;
        for (const [name, value] of [["width", TILE], ["height", TILE], ["patternUnits", "userSpaceOnUse"]] as const) pattern.setAttribute(name, String(value));
        const cells = document.createElementNS(NS, "path");
        cells.setAttribute("d", covered(level));
        cells.setAttribute("fill", "currentColor");
        pattern.append(cells);
        defs.append(pattern);
        strip.setAttribute("fill", `url(#${pattern.id})`);
      }
      this.strips.push(strip);
    }
    svg.append(defs, ...this.strips);
    this.element.append(svg, this.grain);
  }

  /** Lays the paper behind a front, with a dithered band of this width (px) past it. */
  lay(band: number, strip: Strip): void {
    for (let level = 0; level < LEVELS; level++) {
      const corners = strip(level ? line(band, level - 1) : -Infinity, line(band, level));
      this.strips[level].setAttribute("points", corners.map((corner) => corner.join()).join(" "));
    }
    // Past the band's middle most cells are open again: there the grain would lie on the page, not on paper.
    this.grain.style.clipPath = `polygon(${strip(-Infinity, band / 2).map(([x, y]) => `${x}px ${y}px`).join()})`;
  }

  /** Over a box, the front level: `phase` 0 none of it covered, 1 all of it, 2 none again, the front crossing it the same way both times. */
  sweep({ left, top, right, bottom }: Box, phase: number, way: Sweep, band: number): void {
    const height = bottom - top, covering = phase <= 1;
    // Where the solid paper ends, and which way it thins out from there.
    const run = (covering ? phase : phase - 1) * (height + band);
    const [front, out] = covering
      ? way === 1 ? [bottom + band - run, -1] : [top - band + run, 1]
      : way === 1 ? [bottom - run, 1] : [top + run, -1];
    const clamp = (y: number) => Math.max(top, Math.min(bottom, y));
    this.lay(band, (from, to) => {
      const a = clamp(from === -Infinity ? (out > 0 ? top : bottom) : front + out * from), b = clamp(front + out * to);
      return [[left, a], [right, a], [right, b], [left, b]];
    });
  }
}

/**
 * What is drawn on the paper goes with it: erases from a canvas, whose corner is at a whole px (x, y) of the
 * viewport, the cells that a sweep from the top down has opened, the solid paper starting at `front`.
 */
export class PaperCut {
  private readonly open: CanvasPattern[] = [];
  constructor(private readonly pen: CanvasRenderingContext2D, private readonly dpr: number, private readonly x: number, private readonly y: number) {
    const tile = document.createElement("canvas"), ink = tile.getContext("2d")!;
    const cell = Math.max(1, Math.round(CELL * dpr));
    tile.width = tile.height = 4 * cell;
    const fit = new DOMMatrix().translate(-x * dpr, -y * dpr).scale((TILE * dpr) / tile.width);
    // Level by level one more cell of the tile is open.
    for (let level = 1; level < LEVELS; level++) {
      BAYER4.forEach((row, j) => row.forEach((threshold, i) => threshold === level - 1 && ink.fillRect(i * cell, j * cell, cell, cell)));
      const pattern = pen.createPattern(tile, "repeat")!;
      pattern.setTransform(fit);
      this.open.push(pattern);
    }
  }

  cut(front: number, band: number): void {
    const { pen, dpr } = this, { width } = pen.canvas;
    const at = (level: number) => Math.round((front - line(band, level) - this.y) * dpr);
    pen.save();
    pen.globalCompositeOperation = "destination-out";
    pen.fillRect(0, 0, width, Math.max(0, at(LEVELS - 1)));
    this.open.forEach((pattern, i) => {
      const from = Math.max(0, at(i + 1)), to = at(i);
      if (to <= from) return;
      pen.fillStyle = pattern;
      pen.fillRect(0, from, width, to - from);
    });
    pen.restore();
  }
}
