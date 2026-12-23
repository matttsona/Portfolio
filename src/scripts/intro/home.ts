// The home's intro: the harbour town in characters, exactly over the place where the scene will be, broken
// into dots down to the live scene. The scene is painted during the first two movements; if it is late, the
// drawing waits, its water stirring.
import type { Cover, HarbourView, Play } from "../intro";
import { grainedPaper, paintGrain } from "../grain";
import { parseColour } from "../hub/harbour/layers";
import { HORIZON, LIGHTHOUSE, OBSERVATORY } from "../hub/harbour/world";
import { Breaking, Dissolve, thinners, type Area } from "./dots";
import { Sheet, type Script } from "./sheet";
import { sketchVillage } from "./village";
import { Writer } from "./writer";
import { BLOCK, codeOf, type Cell } from "./glyphs";

/** The movements, ms from the start: the drawing, the first tile to break, the lamp, the frame round the scene, the end. */
export const HOME = { draw: 400, breaks: 1700, lamp: 2800, frame: 2780, controls: 2950, end: 3500 } as const;
/** The wave over the scene, and how long a tile stays at each grain. */
const WAVE = 700, GRAIN = 95;
/** The scene can be this late (ms) before the intro gives up waiting for it. */
const PATIENCE = 6000;
/** Work done in a frame on the drawing to come (ms). */
const SLICE = 5;

const mod = (n: number, m: number) => ((n % m) + m) % m;
const BLANK = codeOf(" "), PEN = codeOf(BLOCK);

/** The characters' size: small enough for a house to be a few of them, large enough to read as characters. */
function cellFor(unit: number): Cell {
  const width = unit >= 1 ? 5 : Math.round(5.4 / unit);
  return { width, height: Math.round(width * 1.8), weight: unit < 0.8 ? 2 : 1 };
}

export function homeIntro(cover: Cover, view: HarbourView, light: () => void): Play {
  const { canvas, pen, paper, ink } = cover;
  const { camera, stage } = view, { unit } = camera;
  const box = stage.getBoundingClientRect();
  // The cover: the scene's pixel grid, carried on over the whole window.
  const left = box.left + view.origin.x, top = box.top + view.origin.y;
  const ox = Math.ceil(left / unit), oy = Math.ceil(top / unit);
  canvas.width = ox + Math.ceil((innerWidth - left) / unit);
  canvas.height = oy + Math.ceil((innerHeight - top) / unit);
  Object.assign(canvas.style, { left: `${left - ox * unit}px`, top: `${top - oy * unit}px`, width: `${canvas.width * unit}px`, height: `${canvas.height * unit}px` });
  pen.fillStyle = paper;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  paintGrain(pen, cover.grain, unit, left - ox * unit, top - oy * unit);
  const scene: Area = { x: ox, y: oy, width: camera.cols, height: camera.rows };

  // Where it all starts: the lighthouse, or on a narrow view that leaves it out, the observatory.
  const inView = LIGHTHOUSE.x > camera.x + 12 && LIGHTHOUSE.x < camera.x + camera.cols - 12;
  const spot = inView ? { x: LIGHTHOUSE.x, y: LIGHTHOUSE.y - 60 } : { x: OBSERVATORY.x, y: OBSERVATORY.y - OBSERVATORY.z - 20 };
  const heart = { x: ox + spot.x - camera.x, y: oy + spot.y - camera.y };

  const cell = cellFor(unit);
  // The grid is hung so that the horizon runs along the foot of a row, and the tower stands on a column.
  const hang = { x: mod(spot.x + 0.5 - cell.width / 2 - camera.x, cell.width) - cell.width, y: mod(HORIZON - camera.y, cell.height) - cell.height };
  const sheet = new Sheet(camera.cols - hang.x, camera.rows - hang.y, cell, camera.x + hang.x, camera.y + hang.y);
  const writer = new Writer(pen, cell, sheet.cols, { x: ox + hang.x, y: oy + hang.y }, ink, paper);
  const sketching = sketchVillage(sheet, HOME.draw, spot);
  const cursor = sheet.rowOf(spot.y) * sheet.cols + sheet.colOf(spot.x);
  let sketched = false, script: Script | null = null;
  let drawnAt = 0; // the drawing's clock runs late when the sketch is not ready in time
  let breaking: Breaking | null = null, broke = Infinity, whole = false, lamps = false;
  const inkRgb = parseColour(ink) ?? [255, 255, 255], paperRgb = parseColour(paper) ?? [0, 0, 0];
  const frame = frameLines(stage, ox, oy, left, top, unit);
  let controls: Dissolve | null = null;
  const bar = () => new Dissolve(pen, thinners(pen), { x: 0, y: 0, width: canvas.width, height: oy }, { x: heart.x, y: oy }, 260, 60);
  let traced = 0, controlled = false;

  return (time) => {
    // The cursor, blinking where the light will be.
    if (time < HOME.draw || !script) {
      writer.stamp(cursor, Math.floor(time / 130) % 3 === 2 ? BLANK : PEN);
      const until = performance.now() + SLICE;
      if (sketched) script = sheet.script();
      while (!sketched && performance.now() < until) sketched = sketching.next().done === true;
      if (!script) return false;
      drawnAt = Math.max(0, time - HOME.draw);
      if (time < HOME.draw) return false;
      writer.stamp(cursor, BLANK);
    }
    const clock = time - drawnAt;
    if (broke === Infinity || clock < HOME.breaks + 400) writer.write(script, clock);

    // The scene, once it is there: its grains, one a frame, and the wave when its time comes.
    const live = stage.closest("[data-harbour-live]") !== null;
    let ready = false;
    // (What the end needs is made ready here, a thing a frame.)
    if (!controls) controls = bar();
    else if (!breaking) breaking = new Breaking(pen, view.canvas, scene, heart, WAVE, GRAIN, { sheet: grainedPaper(paper, cover.grain, unit, left, top, scene.width, scene.height) });
    else if (live) ready = breaking.prepare(inkRgb, paperRgb);
    if (broke === Infinity) {
      if (clock < HOME.breaks) return false;
      if (!ready) {
        if (clock > HOME.breaks + 200) writer.stir(script, clock);
        return time > PATIENCE && "leave";
      }
      broke = clock;
    }
    const since = clock - broke + HOME.breaks;
    if (!whole) whole = breaking!.draw(since - HOME.breaks, clock < HOME.breaks + 400);
    if (since >= HOME.lamp && !lamps) {
      lamps = true;
      light();
      cover.open();
    }
    // The frame round the scene: its lines traced, then the bar's controls out of the grain.
    if (since >= HOME.frame) {
      const t = Math.min(1, (since - HOME.frame) / 380), along = 1 - (1 - t) ** 3;
      for (const line of frame) line(pen, traced, along);
      traced = along;
    }
    if (since >= HOME.controls && !controlled) controlled = controls!.draw(since - HOME.controls);
    if (whole && controlled && since >= HOME.end - 200) pen.clearRect(0, 0, canvas.width, canvas.height);
    return whole && controlled && since >= HOME.end;
  };
}

type Tracer = (pen: CanvasRenderingContext2D, from: number, to: number) => void;

/** The page's ruled lines, uncovered as if they were being drawn: the two upright ones down, the bar's across. */
function frameLines(stage: HTMLElement, ox: number, oy: number, left: number, top: number, unit: number): Tracer[] {
  const box = stage.getBoundingClientRect();
  const row = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-row-height")) || box.top / 3;
  const x = (css: number) => ox + (css - left) / unit, y = (css: number) => oy + (css - top) / unit;
  /** A strip of whole px over a line one CSS px thick. */
  const strip = (at: number, thick: number) => [Math.floor(at + 0.01), Math.ceil(at + thick - 0.01) - Math.floor(at + 0.01)] as const;
  const upright = (css: number): Tracer => {
    const [from, thick] = strip(x(css), 1 / unit);
    return (pen, p, q) => pen.clearRect(from, Math.floor(p * pen.canvas.height), thick, Math.ceil((q - p) * pen.canvas.height) + 1);
  };
  const level = (css: number, way: 1 | -1): Tracer => {
    const [from, thick] = strip(y(css), 1 / unit);
    return (pen, p, q) => {
      const { width } = pen.canvas, a = Math.floor(p * width), b = Math.ceil(q * width) + 1;
      pen.clearRect(way > 0 ? a : width - b, from, b - a, thick);
    };
  };
  const gutter = document.querySelector(".navbar") ? parseFloat(getComputedStyle(document.querySelector(".navbar")!).paddingLeft) : box.left;
  return [upright(gutter), upright(innerWidth - gutter - 1), level(row, 1), level(box.top - 1, -1)];
}
