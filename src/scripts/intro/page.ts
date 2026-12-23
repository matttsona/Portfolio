// The intro on every page but the home: a small lighthouse on its horizon, written in characters in the
// middle of the screen and broken into dots down to the harbour's own drawing of it. Its lamp comes on,
// and in its light the page comes out of the grain, from the lamp outwards.
import type { Cover, Play } from "../intro";
import { grainedPaper, paintGrain } from "../grain";
import { parseColour } from "../hub/harbour/layers";
import { LIGHTHOUSE_BOX, paintLighthouse } from "../hub/harbour/art/lighthouse";
import { hash2 } from "../hub/harbour/art/noise";
import { CLEAR, INK, Raster, WARM } from "../hub/harbour/art/raster";
import { PatternCache, dithered } from "../hub/harbour/dither";
import { LIGHTHOUSE } from "../hub/harbour/world";
import { Breaking, Dissolve, thinners, type Area } from "./dots";
import { BLOCK, codeOf } from "./glyphs";
import { Sheet, type Script } from "./sheet";
import { sketchLighthouse } from "./village";
import { Writer } from "./writer";

/** The movements, ms from the start: the drawing, the first tile to break, the lamp, the page, the page in use, the end. */
export const PAGE = { draw: 260, breaks: 960, lamp: 1470, page: 1600, open: 1800, end: 2200 } as const;
/** The picture round the tower, in its own px. */
const BOX = { width: 160, height: 136 } as const;
/** The width the screen must have for the tower and its rock (px of the picture): the sea may run off it. */
const TOWER = 120;
/** The lamp's two beams: how far they open (their slope), in nested steps of a dither. */
const BEAM = [[0.2, 1 / 8], [0.14, 1 / 4], [0.08, 1 / 2]] as const;
/** In the light theme they are ink on the page: half as dense. */
const PALE = 0.5;

export function pageIntro(cover: Cover): Play {
  const { canvas, pen, paper, ink } = cover, pale = document.documentElement.dataset.theme === "light" ? PALE : 1;
  // As the harbour's pixels: whole device pixels, about one CSS px each.
  const dpr = devicePixelRatio || 1, unit = Math.max(1, Math.round(dpr * Math.max(1, innerWidth / 1600))) / dpr;
  canvas.width = Math.ceil(innerWidth / unit);
  canvas.height = Math.ceil(innerHeight / unit);
  Object.assign(canvas.style, { left: "0", top: "0", width: `${canvas.width * unit}px`, height: `${canvas.height * unit}px` });
  pen.fillStyle = paper;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  paintGrain(pen, cover.grain, unit, 0, 0);

  const scale = Math.max(2, Math.min(4, Math.floor(Math.min((canvas.height * 0.62) / BOX.height, canvas.width / TOWER))));
  const area = { x: Math.round((canvas.width - BOX.width * scale) / 2), y: Math.round((canvas.height - BOX.height * scale) / 2), width: BOX.width * scale, height: BOX.height * scale };
  const left = LIGHTHOUSE.x - BOX.width / 2, top = LIGHTHOUSE_BOX.y - 6;
  const heart = { x: area.x + (LIGHTHOUSE.x - left) * scale, y: area.y + 27 * scale };

  // The drawing, on a sheet as wide as the screen: the horizon runs all across it. A column on the tower's axis.
  const cell = { width: scale > 2 ? 8 : 7, height: scale > 2 ? 14 : 12, weight: 1 } as const;
  const lead = heart.x % cell.width - Math.floor(cell.width / 2) - cell.width;
  // … and the horizon along the foot of a row.
  const sea = LIGHTHOUSE.y - 8, drop = (((sea + 0.5 - top) * scale) % cell.height) - cell.height;
  const sheet = new Sheet(canvas.width - lead, area.height - drop, cell, left - (area.x - lead) / scale, top + drop / scale, scale);
  const cursor = sheet.rowOf(LIGHTHOUSE.y - 14) * sheet.cols + sheet.colOf(LIGHTHOUSE.x);

  const inkRgb = parseColour(ink) ?? [255, 255, 255], paperRgb = parseColour(paper) ?? [0, 0, 0];
  // Made ready while the cursor blinks, a thing a frame: a slow processor has just mounted the page.
  let writer!: Writer, script!: Script, picture!: Picture, page!: Dissolve;
  // The tower, and either side of it the sea, as far as the screen goes: the wave runs on along the horizon.
  const waves: { breaking: Breaking; after: number }[] = [];
  /** The bare paper of an area, with its grain. */
  const blank = (at: Area) => grainedPaper(paper, cover.grain, unit, at.x * unit, at.y * unit, at.width, at.height);
  const side = (way: -1 | 1) => {
    const from = way < 0 ? 0 : area.x + area.width, width = way < 0 ? area.x : canvas.width - from;
    if (width <= 0) return;
    const down = (sea - 2 - top) * scale, strip = { x: from, y: area.y + down, width, height: area.height - down };
    // (Whole px of the picture, counted from the tower's.)
    const cols = Math.ceil(width / scale), x = way < 0 ? left - cols : left + BOX.width;
    const made = paintPicture(x, sea - 2, { width: cols, height: BOX.height - (sea - 2 - top) }, scale, ink, paper);
    const at = way < 0 ? { ...strip, x: area.x - cols * scale, width: cols * scale } : strip;
    waves.push({ breaking: new Breaking(pen, made.canvas, at, heart, 200, 62, { under: false, sheet: blank(at) }), after: 40 });
  };
  const makings = [
    () => (writer = new Writer(pen, cell, sheet.cols, { x: lead, y: area.y + drop }, ink, paper)),
    () => {
      for (const way of [-1, 1]) sheet.line([{ x: LIGHTHOUSE.x, y: sea }, { x: LIGHTHOUSE.x + (way * canvas.width) / scale, y: sea }], 0, sheet.hand(PAGE.draw, 330));
      sketchLighthouse(sheet, LIGHTHOUSE, PAGE.draw + 40);
      for (let row = sheet.rowOf(sea) + 1; row < sheet.rows; row++) {
        const hand = sheet.hand(PAGE.draw + 200 + hash2(row, 1, 3) * 160, 300);
        for (let col = 0; col < sheet.cols; col++) {
          const wide = 1 - Math.abs(sheet.at(col, row).x - LIGHTHOUSE.x) / (BOX.width / 2);
          if (hash2(col >> 1, row, 5) < Math.max(0.03, wide * 0.6) && sheet.free(col, row)) sheet.put(col, row, "~", 0, hand);
        }
      }
    },
    () => (script = sheet.script()),
    () => (picture = paintPicture(left, top, BOX, scale, ink, paper)),
    () => waves.push({ breaking: new Breaking(pen, picture.canvas, area, heart, 230, 62, { under: false, sheet: blank(area) }), after: 0 }),
    () => side(-1),
    () => side(1),
    () => (page = new Dissolve(pen, thinners(pen, scale > 2 ? 2 : 1), { x: 0, y: 0, width: canvas.width, height: canvas.height }, heart, 320, 62)),
  ];
  const grain = new PatternCache(pen, (width, height) => Object.assign(document.createElement("canvas"), { width, height }));
  let broken = false, open = false, warmed = false, gone = false, shone = 0;

  const dot = Math.ceil(scale / 2);
  /** The two beams out of the lantern, `reach` of the way to the screen's edges. */
  const shine = (reach: number) => {
    pen.save();
    pen.translate(heart.x, heart.y);
    // (Whole pixels, never smoothed: each frame draws over the last, dot on dot.)
    pen.imageSmoothingEnabled = false;
    pen.scale(dot, dot);
    const far = (canvas.width * 0.6 * reach) / dot;
    for (const [slope, level] of BEAM) {
      pen.fillStyle = grain.get(level * pale, ink)!;
      for (const way of [-1, 1]) {
        pen.beginPath();
        pen.moveTo(way * ((6.5 * scale) / dot), -4);
        pen.lineTo(way * far, -4 - far * slope);
        pen.lineTo(way * far, 4 + far * slope);
        pen.lineTo(way * ((6.5 * scale) / dot), 4);
        pen.fill();
      }
    }
    pen.restore();
  };

  return (time) => {
    makings.shift()?.();
    // (A frame that comes late makes up for the ones that did not.)
    if (time >= PAGE.draw) while (makings.length) makings.shift()!();
    if (time < PAGE.draw) {
      writer.stamp(cursor, Math.floor(time / 90) % 3 === 2 ? codeOf(" ") : codeOf(BLOCK));
      return false;
    }
    // The last hands are still at it when the first tiles break, far from them.
    const writing = time < PAGE.breaks + 300;
    if (writing) writer.write(script, time);
    const ready = waves.every(({ breaking }) => breaking.prepare(inkRgb, paperRgb));
    if (time >= PAGE.breaks && ready && !broken) {
      broken = true;
      for (const { breaking, after } of waves) if (time < PAGE.breaks + after || !breaking.draw(time - PAGE.breaks - after, writing)) broken = false;
    }
    if (time >= PAGE.lamp && shone < 1) shine((shone = Math.min(1, (time - PAGE.lamp) / 130)));
    if (time >= PAGE.lamp && !warmed) {
      warmed = true;
      pen.fillStyle = cover.warm;
      for (const [x, y] of picture.panes) pen.fillRect(area.x + x * scale, area.y + y * scale, scale, scale);
    }
    if (time >= PAGE.open && !open) {
      open = true;
      cover.open();
    }
    if (time >= PAGE.page && !gone) gone = page.draw(time - PAGE.page);
    return gone && time >= PAGE.end;
  };
}

interface Picture {
  canvas: HTMLCanvasElement;
  panes: [number, number][];
}

/** The harbour's own lighthouse, large, on a little sea; and its lantern's panes, for the lamp (its own px). */
function paintPicture(left: number, top: number, box: { width: number; height: number }, scale: number, ink: string, paper: string): Picture {
  const r = new Raster(box.width, box.height, left, top);
  paintLighthouse(r);
  const canvas = document.createElement("canvas");
  canvas.width = box.width * scale;
  canvas.height = box.height * scale;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = paper;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.fillStyle = ink;
  const panes: [number, number][] = [];
  for (let j = 0; j < box.height; j++) {
    for (let i = 0; i < box.width; i++) {
      const c = r.get(left + i, top + j), y = top + j - LIGHTHOUSE.y;
      const wide = Math.max(0.3, 1 - ((left + i - LIGHTHOUSE.x) / (BOX.width / 2)) ** 2);
      if (c === WARM) panes.push([i, j]);
      // Its rock: a low mound, lit on the left.
      const across = left + i - LIGHTHOUSE.x, rise = 9 - Math.round(16 * (across / 38) ** 2 + hash2(across >> 2, 0, 14) * 2);
      const mound = c === CLEAR && rise > -8 && y >= -rise && y < 8;
      if (mound && (y === -rise || y === 7 || dithered(i, j, across < 0 ? 0.4 : 0.16))) pen.fillRect(i * scale, j * scale, scale, scale);
      if (mound) continue;
      const sea = c === CLEAR && (y === -8 || (y > -8 && y % 3 === 0 && hash2((left + i) >> 2, y, 9) < wide * 0.5 && dithered(i, 0, 0.9)));
      if (c === INK || c === WARM || sea) pen.fillRect(i * scale, j * scale, scale, scale);
    }
  }
  return { canvas, panes };
}
