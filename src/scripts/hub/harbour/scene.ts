// The harbour hub (HarbourHub.astro): the painted town at night on one canvas, its two lights, and the
// project links laid over it. The world is painted once (art/paint-world.ts) and kept as canvases in the
// theme's colours (layers.ts); each frame only composes them and the moving things (render.ts). One GSAP
// ticker callback runs while something moves and the harbour is on screen: 30 frames a second for the
// ambient life (waves, boats, windows, the halos, the lights' own motion), up to 60 while the visitor
// aims the observatory, pans or opens a star or a house. The lighthouse turns by itself, always, and follows nothing;
// the observatory lights one spot of the sky: the pointer's, or a manifesto's star. On every arrival the
// town composes itself (arrival.ts); under the first load's intro (../../intro.ts), which draws it, the
// scene is whole at once, dark, and only its lights come on, at the intro's word. Reduced
// motion (at load or later) or the pause button stills the scene; a pointer still aims the observatory.

import { navigate } from "astro:transitions/client";
import { gsap, MOTION_OK, onLanguageChange } from "../../manifest/motion";
import type { PageFeature } from "../../page-features";
import { endIntro, introLamp, introView } from "../../intro";
import { HARBOUR_HOME_EVENT } from "../../navigation";
import { Spot, TAP_HOLD } from "./aim";
import { ARRIVAL, Composition, townOrder } from "./arrival";
import { houseLightSteps, type HouseLight } from "./art/houselight";
import { ZONE, type WorldPicture } from "./art/paint-world";
import { canvasCorner, clientToWorld, fitCamera, panRange, type Box, type Camera, type Point } from "./iso";
import { colourLayers, colourReads, glowOf, paintGlow, readPalette, setPane, type Glow, type Layers, type Palette } from "./layers";
import { inPool, wrapAngle, type Beam, type SpotBeam } from "./lights";
import { collectMarks, placeMarks, setLit, type Mark } from "./marks";
import { offerHouses } from "./opening";
import { createPan } from "./pan";
import { drawFrame, type Arrival, type FrameState, type StarView } from "./render";
import { pause, sliced } from "./slices";
import { keepLayers, layerSteps, worldSteps } from "./warm";
import { FOCUS, FRAMING, HORIZON, LIGHTHOUSE, LIGHTHOUSE_BEAM, OBSERVATORY_POOL, STARS, WORLD, groundOf } from "./world";

/** Towards the viewer, on the ground: the lamp flashes as the beam passes it. */
const TOWARDS_VIEWER = Math.PI / 4;
/** Ambient frames are drawn at most this often (s). */
const AMBIENT_FRAME = 1 / 30;
/** A window changes this often (s), on average. */
const WINDOW_CHANGE = 0.9;
/** Share of the windows lit at once. */
const WINDOWS_LIT = 0.42;
/**
 * The light of the projects' houses, in strengths of art/houselight.ts: at the bottom of its slow pulse, how much
 * the pulse adds, and a hover or a focus, and the flare as it opens, on top. By day (ink on light paper) its colour is far stronger:
 * less of it does, and the lighthouse stays the brighter.
 */
const HOUSE_LIGHT = { night: { low: 0.78, pulse: 0.47, lit: 0.75, flare: 0.65 }, day: { low: 0.4, pulse: 0.28, lit: 0.5, flare: 1.4 } } as const;
/** The pulse's length (s), and how many times a second it is painted again. */
const PULSE = 5.5, PULSE_RATE = 8;
/** As the lights come on, the houses are the last (from this share of their time). */
const HOUSES_LAST = 0.55;
/** A star counts as lit when the pool of light reaches this close to it (world px). */
const STAR_SLACK = 3;
/** After the intro the lights come on in this time (ms), and the windows light one after another with them. */
const LAMPS = 560;
/** The town composing itself: the work done on it in a frame before it starts (ms); a frame moves its clock on by no more than this (ms); and however slow, all of it is there after `most`. */
const COMPOSING = { slice: 6, frame: 1000 / 24, most: 2200 } as const;
/** The view changes size (a stylesheet that comes late) before the composition is this far (ms): it begins again. Later, the town is there. */
const BARELY = 250;
/** The view peeks along the coast this long (s) after the town is there; after the intro, as its lights come on. */
const PEEK_AFTER = 0.2, PEEK_LAMPS = 0.9;
/** HOME pressed on the home: the view eases back to where it opened (s). */
const HOME_TIME = 0.4;
/** The opening: the flare of the star or of the house, then the wipe (s). */
const FLARE_TIME = 0.24;
const WIPE_TIME = 0.6;
const WIPE_BAND = 45;
/** A house's page is fetched while its light spreads: from here on, until it has come, the light spreads at this share of its pace (standing still it would look stuck; in passage-stage.ts's PATIENCE it does not cover the town), and the page takes over with this much covered. */
const WIPE_WAIT = 0.45, WIPE_SLOW = 0.025, WIPE_COVERED = 0.88;
/** A navigation that has not swapped the page after this long gives the scene back (ms). */
const SWAP_WAIT = 4000;
/** A manifesto's star stays this far (CSS px) inside a narrow view when it opens and peeks. */
const STAR_MARGIN = 40;
/** Pan: the margin past the town's edges, the coast's decay (1/s). */
const PAN_MARGIN = 24;
const COAST_DECAY = 4;

/** The test probe on the root: what the scene is doing, in plain numbers. */
export interface HarbourProbe {
  state(): {
    /** The spot the observatory lights (world px). */
    observatory: { x: number; y: number; mode: string };
    /** The lighthouse turns by itself: only its angle (ground units). */
    lighthouse: { angle: number };
    camera: Camera;
    range: { min: number; max: number };
    /** The view is moving by itself (the peek, a coast, a reveal) or under a drag. */
    cameraMoving: boolean;
    motion: boolean;
    paused: boolean;
    ticking: boolean;
    time: number;
    lit: string[];
    armed: string | null;
    opening: string | null;
    /** How far the light of what is opening has spread (0 to 1). */
    wipe: number;
    frames: number;
    scriptMs: { average: number; max: number; over4: number };
    /** The entrance: under way, over (`ms`: how long it took on the wall clock), or none was played. */
    entrance: { phase: "dark" | "waiting" | "playing" | "done" | "none"; ms: number };
    /** From the mount to the scene's start: painting the world (cached after the first visit) and its layers. */
    mountMs: number;
    /** The longest slice of that work without a pause (ms). */
    longestSlice: number;
    /** A theme's recolouring is under way; the longest slice any has taken (ms). */
    recolouring: boolean;
    themeSlice: number;
    /** Colours read back from a canvas so far (layers.ts packed(): none with the site's tokens). */
    colourReads: number;
  };
  /** The zone (sky, sea or land) under a point on the page, or null off the picture. */
  zoneAt(clientX: number, clientY: number): "sky" | "sea" | "land" | null;
  /** A point on the page over `zone`, as near as possible to the view's fractions (fx, fy), clear of the links. */
  clientOf(zone: "sky" | "sea" | "land", fx: number, fy: number): Point | null;
  /** How many of an owner's windows are lit, of how many. */
  windowsOn(owner: string): { on: number; total: number };
  /** A project's house: how strong its light is, and how many times its patch has been painted. */
  houseLight(owner: string): { strength: number; repaints: number } | null;
  /** The world point under a point on the page (null off the picture). */
  worldAt(clientX: number, clientY: number): Point | null;
  /** Both lights now: the observatory's in world px, the lighthouse's in ground units (a, b as x, y). */
  beams(): { observatory: SpotBeam; lighthouse: Beam };
  /** Turns the lighthouse to an angle at once (with motion). */
  turnTo(angle: number): void;
  /** Holds the entrance at a time (ms) and draws it; null lets go: the scene is there. */
  holdEntrance(ms: number | null): void;
  /** Holds the wipe of an opening star at a share of its way; null lets it go on. */
  holdOpening(share: number | null): void;
  /** The colour the scene shows at a world point, as "r,g,b" (the page's grain left out). */
  colourAt(point: Point): string | null;
  /** Where a world point is on the page now. */
  toClient(point: Point): Point;
  resetStats(): void;
}

declare global {
  interface HTMLElement {
    harbourProbe?: HarbourProbe;
  }
}

/** Ticker callbacks alive across every harbour: each root shows the count (a leak would read 2). */
let tickers = 0;
/** The narrow view's peek plays once a visit. */
let peeked = false;

const ZONE_NAMES = ["sky", "sea", "land"] as const;

function samePalette(a: Palette, b: Palette): boolean {
  if (a.paper !== b.paper || a.ink !== b.ink || a.warm !== b.warm) return false;
  const ids = Object.keys(a.accents);
  return ids.length === Object.keys(b.accents).length && ids.every((id) => a.accents[id] === b.accents[id]);
}

interface Parts {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  marksBox: HTMLElement;
  button: HTMLButtonElement | null;
  context: CanvasRenderingContext2D;
}

interface Prepared {
  world: WorldPicture;
  marks: Mark[];
  layers: Layers;
  houses: { mark: Mark; light: HouseLight }[];
  accentValues: Record<string, string>;
  /** From the mount to the scene's start (ms), and the longest slice of work in between. */
  mountMs: number;
  longestSlice: number;
}

/**
 * The harbour on its root. The world is painted (on a first visit) and coloured in short slices, then
 * the scene starts and shows itself whole: until then the stage is the page's bare paper.
 */
export function mountHarbour(root: HTMLElement): PageFeature {
  const stage = root.querySelector<HTMLElement>("[data-harbour-stage]");
  const canvas = root.querySelector<HTMLCanvasElement>("[data-harbour-canvas]");
  const marksBox = root.querySelector<HTMLElement>("[data-harbour-marks]");
  const button = root.querySelector<HTMLButtonElement>("[data-harbour-pause]");
  const context = canvas?.getContext("2d");
  if (!stage || !canvas || !marksBox || !context) {
    showLinks(root);
    return { root, destroy() {} };
  }
  const parts: Parts = { stage, canvas, marksBox, button, context };

  const preparing = new AbortController();
  let scene: PageFeature | null = null;
  let destroyed = false;
  const mountStart = performance.now();
  const slices: number[] = [];
  void (async () => {
    const marks = collectMarks(marksBox);
    // The links are placed before the scene is painted: the keyboard and screen readers have them at once.
    placeEarly(root, stage, canvas, marks);
    // (And again if the stage changes size before the scene, which then sees to it, is there.)
    const resized = new ResizeObserver(() => placeEarly(root, stage, canvas, marks));
    resized.observe(stage);
    preparing.signal.addEventListener("abort", () => resized.disconnect());
    // Each star's colour: its manifesto's accent as the scene has it (HarbourHub.astro). A house's is the lamps' (houselight.ts).
    const accentValues = Object.fromEntries(marks.filter((m) => m.star).map((m) => [m.id, m.link.style.getPropertyValue("--scene-accent") || "var(--foreground)"]));
    // The preparation's phase, on the root until the scene is live: "paint", then "colour".
    root.dataset.harbourPreparing = "paint";
    const world = await sliced(worldSteps(), preparing.signal, slices);
    if (!world) return;
    root.dataset.harbourPreparing = "colour";
    const layers = await sliced(layerSteps(world, readPalette(root, accentValues), context), preparing.signal, slices);
    if (!layers || destroyed) return;
    const mountMs = performance.now() - mountStart;
    // The theme may have changed while the layers were being coloured (the scene's own watch on it starts
    // with the scene): colour them again, in slices too, until they are in the palette the page has now.
    // (sliced() gives null once aborted; a finished recolouring returns nothing.)
    for (let round = 0, palette = readPalette(root, accentValues); round < 4 && !samePalette(palette, layers.palette); round++, palette = readPalette(root, accentValues)) {
      if ((await sliced(colourLayers(layers, world, palette, context), preparing.signal, slices)) === null || destroyed) return;
    }
    const houses: Prepared["houses"] = [];
    for (const mark of marks) {
      if (!mark.lot) continue;
      const light = await sliced(houseLightSteps(world, mark.lot), preparing.signal, slices);
      if (!light || destroyed) return;
      mark.seen = light.seen;
      houses.push({ mark, light });
    }
    delete root.dataset.harbourPreparing;
    resized.disconnect();
    scene = startHarbour(root, parts, { world, marks, layers, houses, accentValues, mountMs, longestSlice: Math.max(...slices) });
  })().catch((error) => {
    console.error(error);
    if (destroyed) return;
    preparing.abort();
    delete root.dataset.harbourPreparing;
    showLinks(root);
  });
  return {
    root,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      preparing.abort();
      delete root.dataset.harbourPreparing;
      root.removeAttribute("data-harbour-placed");
      scene?.destroy();
    },
  };
}

/**
 * There is no scene to be had: the plain list of its links, in place of those laid over it. The intro, which
 * would wait for the scene, ends; and how to use the scene is no longer told.
 */
function showLinks(root: HTMLElement): void {
  root.removeAttribute("data-harbour-placed");
  root.removeAttribute("aria-describedby");
  root.querySelector("#harbour-instructions")?.remove();
  endIntro();
  root.querySelector("[data-harbour-fallback]")?.setAttribute("data-harbour-fallback", "");
}

/** The camera a stage opens with, and how far it may pan. */
function openingView(width: number, height: number, dpr: number, marks: Mark[]): { camera: Camera; range: { min: number; max: number } } {
  const camera = fitCamera({ width, height }, dpr, WORLD, FRAMING);
  const range = panRange(camera, WORLD, FOCUS, PAN_MARGIN);
  // A narrow view opens on the manifestos' stars when they fit in it together, else on the first one.
  if (range.max > range.min) {
    const xs = marks.filter((m) => m.star).map((m) => m.anchor.x);
    const lo = Math.min(...xs), hi = Math.max(...xs);
    const margin = STAR_MARGIN / camera.unit;
    if (xs.length && hi - lo + margin * 2 <= camera.cols) camera.x = Math.round((lo + hi) / 2 - camera.cols / 2);
    else if (xs.length) camera.x = Math.round(lo - margin); // the first manifesto's star, well inside
    camera.x = Math.max(range.min, Math.min(range.max, camera.x));
  }
  return { camera, range };
}

/** The page's own buttons over the stage, which no house's name may cover (CSS px on it). */
function buttonsOver(root: HTMLElement, stage: DOMRect): Box[] {
  return [...root.querySelectorAll("button")].map((button) => button.getBoundingClientRect())
    .filter((box) => box.width > 0)
    .map((box) => ({ x: box.left - stage.left, y: box.top - stage.top, width: box.width, height: box.height }));
}

function placeEarly(root: HTMLElement, stage: HTMLElement, canvas: HTMLCanvasElement, marks: Mark[]): void {
  const rect = stage.getBoundingClientRect();
  const { width, height } = rect;
  if (width < 1 || height < 1) return;
  root.setAttribute("data-harbour-placed", "");
  const dpr = window.devicePixelRatio || 1;
  const { camera } = openingView(width, height, dpr, marks);
  placeMarks(marks, camera, { x: 0, y: 0 }, { width, height }, buttonsOver(root, rect), true);
  introView({ stage, canvas, camera, origin: canvasCorner(rect, dpr) });
}

/** Starts the scene; should it fail half way, all that it had set going ends with it. */
function startHarbour(root: HTMLElement, parts: Parts, prepared: Prepared): PageFeature {
  const lifecycle = new AbortController();
  try {
    return runHarbour(root, parts, prepared, lifecycle);
  } catch (error) {
    lifecycle.abort();
    throw error;
  }
}

function runHarbour(root: HTMLElement, parts: Parts, prepared: Prepared, lifecycle: AbortController): PageFeature {
  const { stage, canvas, marksBox, button, context } = parts;
  const { world, marks, layers, accentValues, mountMs, longestSlice } = prepared;
  const options = { signal: lifecycle.signal };
  /** What ends with the scene is said where it begins. */
  const atEnd = (run: () => void) => lifecycle.signal.addEventListener("abort", run, { once: true });
  const query = matchMedia(MOTION_OK);

  // --- The lights ------------------------------------------------------------------------------------
  const skyOrigin = world.observatoryBeam;
  const lamp = groundOf(LIGHTHOUSE.x, LIGHTHOUSE.y);
  const seaOrigin: Point = { x: lamp.a, y: lamp.b };
  // The observatory by itself rests on the manifestos' stars, in the registry's order.
  const manifestStars: Point[] = marks.filter((m) => m.star).map((m) => m.star!);
  if (!manifestStars.length) manifestStars.push(STARS[0]);
  const observatory = new Spot({ rate: 7, maxSpeed: 1600, dwell: 9 }, manifestStars);
  // The lighthouse: a steady full turn every LIGHTHOUSE_BEAM.turn seconds of the scene's own time, from
  // its rest pose; at rest under reduced motion, still where it is while paused.
  let sweep = 0;
  const lighthouseAngle = () => (motion ? wrapAngle(LIGHTHOUSE_BEAM.rest + sweep) : LIGHTHOUSE_BEAM.rest);
  // Both lights as the frame draws them: two objects, refilled.
  const spotBeam: SpotBeam = { origin: skyOrigin, target: { x: 0, y: 0 }, radius: OBSERVATORY_POOL };
  const skySpot = (): SpotBeam => {
    spotBeam.target.x = observatory.x;
    spotBeam.target.y = observatory.y;
    return spotBeam;
  };
  const groundBeam: Beam = { origin: seaOrigin, angle: 0, spread: LIGHTHOUSE_BEAM.spread, length: LIGHTHOUSE_BEAM.reach, height: LIGHTHOUSE.y - world.lighthouseLamp.y, shade: world.beamReach };
  const seaBeam = (): Beam => {
    groundBeam.angle = lighthouseAngle();
    return groundBeam;
  };

  // --- State ------------------------------------------------------------------------------------------
  let motion = query.matches;
  let paused = false;
  let onScreen = true;
  let ticking = false;
  let destroyed = false;
  let dirty = true;
  let ambient = 0; // ambient seconds: frozen while still
  let recolour: AbortController | null = null; // a theme's recolouring under way (see themeWatch)
  let themeSlice = 0; // the longest slice of a recolouring (ms), the probe's
  // The entrance: "waiting" for its first frame, then "playing" since entranceAt (ms), its own clock at
  // entranceClock: the town composes itself, then its lights come on. Under the first load's intro it is
  // "dark" at first: all there, its lights off until the intro's word, and only they are to come.
  // From a home to a home (About's X on its own route) there is none: the page has never left.
  const lamps = motion ? introLamp() : null;
  let entrance: "dark" | "waiting" | "playing" | "done" | "none" = lamps ? "dark" : motion && root.dataset.arrival !== "here" ? "waiting" : "none";
  let entranceAt = 0, entranceClock = 0, entranceMs = 0;
  let entranceHeld: number | null = null; // the probe's
  let composition: Composition | null = null;
  const arrival: Arrival = { lights: entrance === "none" ? 1 : 0 };
  let last = performance.now() / 1000;
  let drawnAt = -Infinity;
  let windowClock = 0;
  const lively = () => motion && !paused;

  let camera: Camera = fitCamera({ width: 1, height: 1 }, 1, WORLD, FRAMING);
  let range = { min: camera.x, max: camera.x };
  let cameraX = camera.x; // fractional while panning
  let homeX = camera.x; // where the view opens: HOME brings it back there
  let coast = 0; // art px/s
  let origin: Point = { x: 0, y: 0 }; // the canvas's corner in the stage (CSS px)
  const stageSize = { width: 0, height: 0 };
  let buttons: Box[] = [];
  let cameraTween: gsap.core.Tween | null = null;

  const stars: StarView[] = STARS.map((slot) => {
    const mark = marks.find((m) => m.star?.id === slot.id);
    const accent = mark ? layers.palette.accents[mark.id] ?? layers.palette.ink : null;
    return { slot, accent, lit: 0, flare: 0, now: false };
  });
  const markOfStar = new Map(marks.filter((m) => m.star).map((m) => [m.star!.id, m]));

  // Windows: a share lit, seeded so every visit starts the same; the scene changes one now and then.
  const windowsOn = world.windows.map((_, i) => ((i * 2654435761) >>> 0) % 100 < WINDOWS_LIT * 100);
  /** Until the lights are on, only the windows whose turn has come. */
  const turnOf = (i: number) => ((i * 7919) % 97) / 97;
  const awake = (i: number) => arrival.lights === 1 || turnOf(i) < arrival.lights;
  const relight = () => world.windows.forEach((w, i) => setPane(layers, w.pixels, (windowsOn[i] && awake(i))));
  /** The windows whose turn has come since the last call. */
  let woken = -1;
  const wakeWindows = () => {
    world.windows.forEach((w, i) => {
      const turn = turnOf(i);
      if (turn >= woken && turn < arrival.lights && windowsOn[i]) setPane(layers, w.pixels, true);
    });
    woken = arrival.lights;
  };
  relight();

  // The projects' houses: always lit, the light over whatever their windows do (render.ts).
  interface House {
    mark: Mark;
    glow: Glow;
    /** 0 at rest ... 1 hovered or focused. */
    lit: number;
    repaints: number;
  }
  const houses: House[] = prepared.houses.map(({ mark, light }) => ({ mark, glow: glowOf(light), lit: 0, repaints: 0 }));
  const glows = houses.map((house) => house.glow);
  let pulse = 0; // seconds: stands still when the scene does, and under About
  /** About is open over the page. */
  const covered = () => root.closest("[inert]") !== null;
  function houseStrength(house: House): number {
    const { low, pulse: more, lit, flare } = HOUSE_LIGHT[layers.day ? "day" : "night"];
    const breath = 0.5 + 0.5 * Math.cos((Math.floor(pulse * PULSE_RATE) / PULSE_RATE) * ((Math.PI * 2) / PULSE));
    const on = Math.max(0, (arrival.lights - HOUSES_LAST) / (1 - HOUSES_LAST));
    return on * (low + more * breath + lit * house.lit + (opening?.mark === house.mark ? flare * wipe.flare : 0));
  }

  let armed: Mark | null = null;
  let hovered: Mark | null = null;
  let over: Point | null = null; // where the mouse is over the stage, moving or still (CSS px of the page)
  let focused: Mark | null = null;
  let opening: { mark: Mark; timeline: gsap.core.Timeline | null; listening: AbortController; failSafe: number } | null = null;
  const wipe = { flare: 0, progress: 0 };

  // --- Stats (the probe's) -----------------------------------------------------------------------------
  const stats = { frames: 0, total: 0, max: 0, over4: 0 };

  // --- Camera -------------------------------------------------------------------------------------------
  function setCameraX(x: number): void {
    cameraX = Math.max(range.min, Math.min(range.max, x));
    const whole = Math.round(cameraX);
    if (whole === camera.x) return;
    if (composition) endEntrance(performance.now());
    camera = { ...camera, x: whole };
    placeMarks(marks, camera, origin, stageSize, buttons);
    restInView();
    root.dataset.harbourCameraX = String(whole);
    dirty = true;
    follow();
  }

  /** The observatory rests on a manifesto's star that is in view, when one is. */
  function restInView(): void {
    const inView = manifestStars.filter((p) => p.x > camera.x && p.x < camera.x + camera.cols);
    observatory.rests(inView.length ? inView : manifestStars);
  }

  function fit(): void {
    const rect = stage!.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const dpr = window.devicePixelRatio || 1;
    const next = openingView(rect.width, rect.height, dpr, marks);
    const keep = range.max > range.min && next.range.max > next.range.min && camera.cols === next.camera.cols;
    homeX = next.camera.x;
    camera = keep ? { ...next.camera, x: camera.x } : next.camera;
    range = next.range;
    // What is composing itself was laid out for the view as it was.
    let again = false;
    if (composition && (canvas!.width !== camera.cols || canvas!.height !== camera.rows)) {
      again = entrance === "waiting" || entranceClock < BARELY;
      if (!again) endEntrance(performance.now());
    }
    cameraX = Math.max(range.min, Math.min(range.max, camera.x));
    camera.x = Math.round(cameraX);
    stageSize.width = rect.width;
    stageSize.height = rect.height;
    if (canvas!.width !== camera.cols) canvas!.width = camera.cols;
    if (canvas!.height !== camera.rows) canvas!.height = camera.rows;
    context!.imageSmoothingEnabled = false;
    origin = canvasCorner(rect, dpr);
    canvas!.style.left = `${origin.x}px`;
    canvas!.style.top = `${origin.y}px`;
    canvas!.style.width = `${camera.cols * camera.unit}px`;
    canvas!.style.height = `${camera.rows * camera.unit}px`;
    root.dataset.harbourUnit = String(camera.unit);
    root.dataset.harbourPixel = String(camera.pixel);
    root.dataset.harbourCameraX = String(camera.x);
    root.toggleAttribute("data-harbour-pannable", range.max > range.min);
    measureMarks();
    restInView();
    // Sizing the canvas emptied it: drawn again before the browser shows it. (And the light may have another
    // star to go to: the ticker runs at least once, also when nothing else moves.)
    dirty = true;
    if (again) arrive();
    else draw();
    follow();
    wake();
  }

  /** The links and their names in their places, their sizes read again. */
  function measureMarks(): void {
    buttons = buttonsOver(root, stage!.getBoundingClientRect());
    placeMarks(marks, camera, origin, stageSize, buttons, true);
  }

  /** Moves the view so a link is well inside it (narrow views, keyboard focus). */
  function reveal(mark: Mark): void {
    if (range.max <= range.min) return;
    const margin = Math.min(60, camera.cols / 4);
    const x = mark.anchor.x;
    if (x > camera.x + margin && x < camera.x + camera.cols - margin) return;
    glide(Math.max(range.min, Math.min(range.max, x - camera.cols / 2)), 0.5);
  }

  /** The view eases to a place (at once without motion). */
  function glide(goal: number, duration: number): void {
    stopCamera();
    if (!motion) {
      setCameraX(goal);
      return wake();
    }
    const proxy = { x: cameraX };
    cameraTween = gsap.to(proxy, { x: goal, duration, ease: "power2.out", onUpdate: () => setCameraX(proxy.x), onComplete: () => (cameraTween = null) });
    wake();
  }

  // HOME pressed on the home itself (navigation.ts): back to the view it opened with, if it was moved. Not
  // while a star opens: the page is about to leave, and its wipe keeps the view it started from.
  document.addEventListener(HARBOUR_HOME_EVENT, () => {
    if (opening || pan.active || (Math.round(cameraX) === homeX && !cameraTween && !coast)) return;
    glide(homeX, HOME_TIME);
  }, options);

  function stopCamera(): void {
    cameraTween?.kill();
    cameraTween = null;
    coast = 0;
  }

  function peek(delay: number): void {
    if (peeked || !motion || range.max <= range.min) return;
    peeked = true;
    const start = cameraX;
    // Towards the harbour, but never so far that a manifesto's star leaves the view.
    const margin = STAR_MARGIN / camera.unit;
    const stars = marks.filter((m) => m.star).map((m) => m.anchor.x);
    const keep = stars.length ? Math.min(...stars) - margin - start : Infinity;
    const reach = Math.min(range.max - start, Math.max(28, (range.max - range.min) * 0.22), keep);
    if (reach < 8) return;
    const proxy = { x: start };
    cameraTween = gsap.timeline({ delay, onComplete: () => (cameraTween = null) })
      .to(proxy, { x: start + reach, duration: 0.9, ease: "power2.inOut", onUpdate: () => setCameraX(proxy.x) })
      .to(proxy, { x: start, duration: 1.1, ease: "power2.inOut", onUpdate: () => setCameraX(proxy.x) }, "+=0.25") as unknown as gsap.core.Tween;
    wake();
  }

  const pan = createPan(stage, {
    enabled: () => range.max > range.min && !opening && !destroyed,
    start() {
      stopCamera();
      wake();
    },
    end(velocity) {
      coast = motion ? -velocity / camera.unit : 0;
      follow();
      wake();
    },
  }, lifecycle.signal);

  // --- The ticker -----------------------------------------------------------------------------------------
  /** All is set up. (gsap's ticker, asleep, ticks in the very call that wakes it: the entrance would begin before there is anything to compose.) */
  let ready = false;
  const canTick = () => ready && !destroyed && onScreen && !document.hidden;
  const interacting = () => pan.active || coast !== 0 || cameraTween !== null || opening !== null || observatory.moving || entering();
  const still = () => !lively() && !interacting() && !observatory.timed && !dirty && !easing();
  const easing = () => stars.some((s) => s.accent && Math.abs(s.lit - (litTarget(s) ? 1 : 0)) > 0.01) || houses.some((h) => h.lit !== houseTarget(h));

  function setTickers(delta: number): void {
    tickers += delta;
    root.dataset.harbourTickers = String(tickers);
  }
  function wake(): void {
    if (ticking || !canTick() || still()) return;
    ticking = true;
    last = performance.now() / 1000;
    gsap.ticker.add(tick);
    setTickers(1);
    root.setAttribute("data-harbour-ticking", "");
  }
  function sleep(): void {
    if (!ticking) return;
    ticking = false;
    gsap.ticker.remove(tick);
    setTickers(-1);
    root.removeAttribute("data-harbour-ticking");
  }

  atEnd(() => {
    destroyed = true;
    sleep();
    composition = null;
    stopCamera();
    if (button) button.hidden = true;
    for (const mark of marks) {
      for (const name of ["data-lit", "data-armed", "data-focus", "data-off", "data-side", "data-named"]) mark.link.removeAttribute(name);
    }
    for (const name of ["data-harbour-live", "data-harbour-placed", "data-harbour-lit", "data-harbour-entering", "data-harbour-stale", "data-harbour-ticking", "data-harbour-opening", "data-harbour-still", "data-harbour-pannable", "data-paused"]) root.removeAttribute(name);
  });

  /** The town is to compose itself: it goes off the canvas in the same task as it is drawn there, whole and dark. */
  function arrive(): void {
    entrance = "waiting";
    entranceClock = arrival.lights = 0;
    woken = -1;
    relight();
    composition = null;
    draw();
    composing(() => {
      composition = new Composition(canvas!, layers.palette, townOrder(camera, world, canvas!.height));
      return true;
    });
    draw();
    dirty = true;
  }
  /** Work of the composition's. Should it go wrong (a canvas that cannot be read, no memory), the town is there without it: false. */
  function composing(work: () => boolean): boolean {
    try {
      return work();
    } catch (error) {
      console.error(error);
      endEntrance(performance.now());
      return false;
    }
  }

  /** The entrance's clock. It starts with the first frame that shows something of it, and is not run ahead by a slow one. */
  function stepEntrance(now: number, seconds: number): void {
    if (entrance === "waiting") {
      if (composition && !composing(() => composition!.prepare(COMPOSING.slice))) return;
      entrance = "playing";
      entranceAt = now;
      root.setAttribute("data-harbour-entering", "");
    } else entranceClock = now - entranceAt > COMPOSING.most ? Infinity : entranceClock + Math.min(seconds * 1000, COMPOSING.frame);
    const at = entranceHeld ?? entranceClock;
    const [from, to] = composition ? ARRIVAL.lights : [0, LAMPS];
    arrival.lights = Math.max(0, Math.min(1, (at - from) / (to - from)));
    dirty = true;
    wakeWindows();
    if (at < (composition ? ARRIVAL.end : LAMPS)) return;
    const composed = composition !== null;
    endEntrance(now);
    if (composed) peek(PEEK_AFTER);
  }
  /** All of the scene is there, now. */
  function endEntrance(now: number): void {
    if (entrance === "playing") entranceMs = now - entranceAt;
    entrance = entrance === "playing" ? "done" : "none";
    arrival.lights = 1;
    composition = null;
    root.removeAttribute("data-harbour-entering");
    relight();
    dirty = true;
  }
  /** The visitor does something: the town they came for is there. */
  function hurry(): void {
    if (!composition || !entering() || entranceHeld !== null) return;
    endEntrance(performance.now());
    wake();
  }
  for (const type of ["pointerdown", "click", "wheel", "keydown", "touchstart"] as const) window.addEventListener(type, hurry, { capture: true, passive: true, signal: lifecycle.signal });
  const entering = () => entrance === "waiting" || entrance === "playing";

  function litTarget(star: StarView): boolean {
    const mark = markOfStar.get(star.slot.id);
    return !!mark && (mark.lit || armed === mark || focused === mark || opening?.mark === mark);
  }

  const houseTarget = ({ mark }: House) => (hovered === mark || focused === mark || armed === mark || opening?.mark === mark ? 1 : 0);

  function tick(): void {
    if (!canTick()) return sleep();
    const started = performance.now();
    const now = started / 1000;
    const dt = Math.min(0.1, Math.max(0, now - last));
    last = now;
    if (entering()) stepEntrance(started, dt);
    const live = lively();
    if (live) {
      ambient += dt;
      if (houses.length && !covered()) pulse += dt;
      // (The lighthouse starts turning as its lamp comes on.)
      if (arrival.lights > 0) sweep = (sweep + (dt * Math.PI * 2) / LIGHTHOUSE_BEAM.turn) % (Math.PI * 2);
    }

    // The view: a pan, its coast, or a tween (which sets it itself).
    const moved = pan.take();
    if (moved) setCameraX(cameraX - moved / camera.unit);
    else if (coast && !pan.active) {
      setCameraX(cameraX + coast * dt);
      coast *= Math.exp(-COAST_DECAY * dt);
      if (Math.abs(coast) < 4 || cameraX <= range.min || cameraX >= range.max) coast = 0;
    }

    // The lights.
    const own = motion ? (paused ? "freeze" : "move") : "rest";
    if (observatory.step(dt, now, motion, own)) dirty = true;

    // A pointer resting on a star's link keeps the light there.
    if (hovered?.star) observatory.point(hovered.star);
    // Which stars the pool of light reaches (once it is on): their links show their names.
    const spot = skySpot();
    for (const mark of marks) if (mark.star) setLit(mark, arrival.lights === 1 && inPool(spot, mark.star, STAR_SLACK));
    for (const star of stars) {
      if (!star.accent) continue;
      // A star focused during the entrance is there, lit, at once.
      star.now = entering() && focused !== null && markOfStar.get(star.slot.id) === focused;
      const goal = litTarget(star) ? 1 : 0;
      if (star.lit === goal) continue;
      star.lit = motion && !star.now ? goal + (star.lit - goal) * Math.exp(-10 * dt) : goal;
      if (Math.abs(star.lit - goal) < 0.01) star.lit = goal;
      dirty = true;
    }

    for (const house of houses) {
      const goal = houseTarget(house);
      if (house.lit === goal) continue;
      house.lit = motion ? goal + (house.lit - goal) * Math.exp(-10 * dt) : goal;
      if (Math.abs(house.lit - goal) < 0.01) house.lit = goal;
      dirty = true;
    }

    // Windows come and go.
    if (live) {
      windowClock += dt;
      while (windowClock > WINDOW_CHANGE) {
        windowClock -= WINDOW_CHANGE * (0.5 + Math.random());
        const i = Math.floor(Math.random() * windowsOn.length);
        const share = windowsOn.filter(Boolean).length / windowsOn.length;
        const on = !windowsOn[i] && share < WINDOWS_LIT + 0.08 ? true : windowsOn[i] && share > WINDOWS_LIT - 0.08 ? false : windowsOn[i];
        if (on !== windowsOn[i]) {
          windowsOn[i] = on;
          const w = world.windows[i];
          setPane(layers, w.pixels, on && awake(i));
        }
      }
    }

    const fast = interacting();
    // (While the town's grains are worked out, the canvas stays bare.)
    if (entrance !== "waiting" && (dirty || fast || (live && now - drawnAt >= AMBIENT_FRAME - 0.004))) {
      draw();
      drawnAt = now;
      dirty = false;
    }
    const spent = performance.now() - started;
    stats.frames++;
    stats.total += spent;
    stats.max = Math.max(stats.max, spent);
    if (spent > 4) stats.over4++;
    if (still()) sleep();
  }

  const boatFrameList = world.boats.map(() => 0);
  /** Each boat's frame at a time (one array, refilled). */
  function boatFrames(t: number): number[] {
    for (let i = 0; i < boatFrameList.length; i++) boatFrameList[i] = Math.floor(t * 2.1 + i * 1.7);
    return boatFrameList;
  }

  function frameState(): FrameState {
    const t = ambient;
    const flash = Math.max(0, Math.cos(lighthouseAngle() - TOWARDS_VIEWER));
    let wipeState: FrameState["wipe"] = null;
    const house = houses.find(({ mark }) => mark === opening?.mark);
    const c = opening?.mark.star ?? house?.glow.light.source;
    if (c && wipe.progress > 0) {
      const far = Math.max(
        Math.hypot(c.x - camera.x, c.y - camera.y),
        Math.hypot(c.x - camera.x - camera.cols, c.y - camera.y),
        Math.hypot(c.x - camera.x, c.y - camera.y - camera.rows),
        Math.hypot(c.x - camera.x - camera.cols, c.y - camera.y - camera.rows),
      );
      const accent = house ? layers.palette.warm : stars.find((s) => s.slot === c)?.accent ?? layers.palette.ink;
      wipeState = { centre: { x: c.x, y: c.y }, radius: wipe.progress * (far + WIPE_BAND + 4), accent };
    }
    for (const star of stars) star.flare = opening?.mark.star?.id === star.slot.id ? wipe.flare : 0;
    return {
      camera,
      time: t,
      seaFrame: Math.floor(t * 5),
      observatory: skySpot(),
      lighthouse: seaBeam(),
      lampFlash: flash ** 14,
      // (The manifestos' stars take their colour with the lights.)
      stars: arrival.lights === 0 ? stars.map((star) => ({ ...star, accent: null })) : stars,
      glows,
      boatFrames: boatFrames(t),
      wipe: wipeState,
      arrival,
    };
  }

  function draw(): void {
    if (recolour) return; // the layers are being recoloured: the last frame stays
    for (const house of houses) {
      const { box } = house.glow.light;
      if (box.x > camera.x + camera.cols || box.x + box.width < camera.x || box.y > camera.y + camera.rows) continue;
      const before = house.glow.shown;
      paintGlow(house.glow, layers.palette, houseStrength(house));
      if (house.glow.shown !== before) house.repaints++;
    }
    // (The houses' names come with the lights.)
    root.toggleAttribute("data-harbour-lit", arrival.lights === 1);
    drawFrame(context!, layers, world, frameState());
    if (!composition) return;
    const drawn = composing(() => {
      composition!.draw(context!, entrance === "waiting" ? -1 : (entranceHeld ?? entranceClock));
      return true;
    });
    if (!drawn) drawFrame(context!, layers, world, frameState());
  }

  // --- Pointer: aiming ---------------------------------------------------------------------------------
  function worldAt(clientX: number, clientY: number): Point | null {
    const rect = stage!.getBoundingClientRect();
    const p = clientToWorld(camera, { x: rect.left + origin.x, y: rect.top + origin.y }, { x: clientX, y: clientY });
    const x = Math.floor(p.x), y = Math.floor(p.y);
    if (x < 0 || y < 0 || x >= WORLD.width || y >= WORLD.height) return null;
    return p;
  }
  function zoneOf(p: Point): number {
    return world.zones[Math.floor(p.y) * WORLD.width + Math.floor(p.x)];
  }

  /** `tap`: a touch, which leaves no pointer behind: the light stays there a while. */
  function aimAt(clientX: number, clientY: number, tap = false): void {
    if (opening) return;
    const p = worldAt(clientX, clientY);
    // The sky answers (the lighthouse follows nothing); off it, the light goes back to a star.
    if (p && zoneOf(p) === ZONE.sky) observatory.point(skyPoint(p), tap ? performance.now() / 1000 + TAP_HOLD : Infinity);
    else if (observatory.held) observatory.leave();
    else return;
    dirty = true;
    wake();
  }

  /** The view moved under a pointer at rest: the light stays under the pointer. */
  function follow(): void {
    if (over && !hovered?.star && !pan.active) aimAt(over.x, over.y);
  }

  /** The nearest spot of the sky in view whose pool the stage's edges leave whole; never below the horizon. */
  function skyPoint(p: Point): Point {
    const r = Math.min(OBSERVATORY_POOL, camera.cols / 2);
    return {
      x: Math.max(camera.x + r, Math.min(camera.x + camera.cols - r, p.x)),
      y: Math.min(HORIZON, Math.max(camera.y + r, p.y)),
    };
  }

  stage.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") over = { x: event.clientX, y: event.clientY };
    if (pan.active || (event.pointerType !== "mouse" && event.buttons)) return;
    // On a star's link the light goes to the star itself (tick).
    if (!hovered?.star) aimAt(event.clientX, event.clientY);
  }, options);

  stage.addEventListener("pointerleave", () => {
    over = null;
    observatory.leave();
    dirty = true;
    wake();
  }, options);

  // --- Links: hover, focus, touch, opening -----------------------------------------------------------
  const markOf = (target: EventTarget | null) => {
    const link = target instanceof Element ? target.closest<HTMLAnchorElement>("a[data-harbour-link]") : null;
    return link ? marks.find((m) => m.link === link) ?? null : null;
  };

  function showHouse(): void {
    for (const house of houses) setLit(house.mark, houseTarget(house) === 1);
    if (easing()) wake();
  }

  marksBox.addEventListener("pointerover", (event) => {
    const mark = markOf(event.target);
    if (mark === hovered) return;
    hovered = mark;
    if (mark?.star) {
      dirty = true;
      wake();
    }
    showHouse();
  }, options);
  marksBox.addEventListener("pointerout", (event) => {
    if (markOf(event.relatedTarget) === hovered) return;
    hovered = null;
    showHouse();
  }, options);

  function aimFor(mark: Mark, how: "focus" | "release"): void {
    if (!mark.star) return;
    if (how === "focus") observatory.focus(mark.star);
    else observatory.release();
    dirty = true;
    wake();
  }

  root.addEventListener("focusin", (event) => {
    const mark = markOf(event.target);
    if (!mark) return;
    hurry();
    focused = mark;
    mark.link.setAttribute("data-focus", "");
    aimFor(mark, "focus");
    reveal(mark);
    showHouse();
  }, options);
  root.addEventListener("focusout", (event) => {
    const mark = markOf(event.target);
    if (!mark || focused !== mark) return;
    mark.link.removeAttribute("data-focus");
    focused = null;
    if (armed !== mark && !opening) aimFor(mark, "release");
    showHouse();
  }, options);

  function arm(mark: Mark | null): void {
    if (armed === mark) return;
    if (armed) {
      armed.link.removeAttribute("data-armed");
      if (focused !== armed && !opening) aimFor(armed, "release");
    }
    armed = mark;
    if (mark) {
      mark.link.setAttribute("data-armed", "");
      aimFor(mark, "focus");
      reveal(mark);
    }
    showHouse();
  }

  let lastPointer = "";
  root.addEventListener("pointerdown", (event) => {
    lastPointer = event.pointerType;
    if (cameraTween && !opening) stopCamera();
    const mark = markOf(event.target);
    if (armed && mark !== armed) arm(null);
    // A press on the scene itself aims (a tap on touch screens); the pause button does not.
    if (!mark && event.target instanceof Node && stage.contains(event.target)) aimAt(event.clientX, event.clientY, event.pointerType !== "mouse");
  }, { capture: true, signal: lifecycle.signal });

  root.addEventListener("click", (event) => {
    const mark = markOf(event.target);
    if (!mark || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const touch = lastPointer === "touch" && event.detail !== 0;
    lastPointer = "";
    if (touch && armed !== mark) {
      event.preventDefault();
      arm(mark);
      return;
    }
    if (mark.kind !== "manifest") return; // projects and experiments: a plain link (a project's page asks for openHouse, below)
    event.preventDefault();
    open(mark);
  }, options);

  // --- Opening a star, or a house ------------------------------------------------------------------
  /** The flare, then the wipe. */
  function spread(): gsap.core.Timeline {
    wipe.flare = wipe.progress = 0;
    return gsap.timeline({ onUpdate: () => (dirty = true) })
      .to(wipe, { flare: 1, duration: FLARE_TIME, ease: "power2.out" })
      .to(wipe, { progress: 1, duration: WIPE_TIME, ease: "power1.in" }, FLARE_TIME * 0.5);
  }

  /** The page of a house is on its way, by its link or by the browser's Forward (opening.ts): its light covers the town for it. */
  atEnd(offerHouses((path) => {
    const mark = marks.find((m) => m.lot && m.link.pathname.replace(/\/+$/, "") === path);
    const source = houses.find((house) => house.mark === mark)?.glow.light.source;
    if (!mark || !source || opening || !ready || !lively()) return null;
    if (source.x < camera.x || source.x > camera.x + camera.cols || source.y < camera.y || source.y > camera.y + camera.rows) return null;
    hurry();
    stopCamera();
    let here = false;
    const timeline = spread();
    const mine = (opening = { mark, timeline, listening: new AbortController(), failSafe: 0 });
    // (The ease is a square: this far in time, that far on its way.)
    timeline.call(() => void (here || timeline.timeScale(WIPE_SLOW)), undefined, FLARE_TIME * 0.5 + WIPE_TIME * Math.sqrt(WIPE_WAIT));
    root.setAttribute("data-harbour-opening", mark.id);
    wake();
    return {
      arrived() {
        if (opening !== mine) return; // called off meanwhile
        here = true;
        timeline.timeScale(1);
      },
      covered: () => wipe.progress >= WIPE_COVERED,
      release: () => opening === mine && callOff(),
    };
  }));

  function open(mark: Mark): void {
    if (opening || !mark.star) return;
    const href = mark.link.getAttribute("href") ?? mark.link.href;
    stopCamera();
    observatory.lock(mark.star);
    const listening = new AbortController();
    opening = { mark, timeline: null, listening, failSafe: 0 };
    root.setAttribute("data-harbour-opening", mark.id);
    dirty = true;
    if (!motion) return go(href);
    const on = { signal: listening.signal };
    document.addEventListener("keydown", (event) => event.key === "Escape" && callOff(), on);
    document.addEventListener("astro:before-preparation", () => callOff(), on);
    opening.timeline = spread().call(() => go(href));
    wake();
  }

  function go(href: string): void {
    if (!opening) return;
    opening.listening.abort();
    const current = opening;
    current.failSafe = window.setTimeout(() => opening === current && callOff(), SWAP_WAIT);
    void navigate(href);
  }

  function callOff(): void {
    if (!opening) return;
    const { mark, timeline, listening, failSafe } = opening;
    timeline?.kill();
    listening.abort();
    window.clearTimeout(failSafe);
    opening = null;
    wipe.flare = wipe.progress = 0;
    root.removeAttribute("data-harbour-opening");
    observatory.unlock();
    if (armed === mark) arm(null);
    dirty = true;
    wake();
  }

  // --- Motion, pause, theme, size, visibility ------------------------------------------------------
  function syncMotion(): void {
    motion = query.matches;
    if (button) button.hidden = !motion;
    root.toggleAttribute("data-harbour-still", !lively());
    if (!motion) {
      stopCamera();
      if (opening?.timeline) opening.timeline.progress(1); // straight to the page
      for (const star of stars) star.lit = litTarget(star) ? 1 : 0;
      for (const house of houses) house.lit = houseTarget(house);
      pulse = 0;
      if (!observatory.held) observatory.rest();
      if (entering() || entrance === "dark") endEntrance(performance.now());
      sweep = 0; // the lighthouse back to rest; with motion again, it turns on from there
    }
    dirty = true;
    wake();
  }
  query.addEventListener("change", syncMotion, options);
  if (button) button.hidden = !motion;
  root.toggleAttribute("data-harbour-still", !lively());

  button?.addEventListener("click", () => {
    paused = !paused;
    root.toggleAttribute("data-paused", paused);
    root.toggleAttribute("data-harbour-still", !lively());
    dirty = true;
    wake();
  }, options);

  // A theme switch recolours the layers in slices, as the mount does: the frame on screen stays as it
  // is until they are done (no frame is drawn from half-recoloured layers), and a later switch restarts.
  // The new colours are read in a task of their own: reading them makes the browser restyle the page, and
  // in the click's own task that would add to the switch's.
  // Meanwhile that frame, drawn in the other theme, shows in negative (data-harbour-stale, HarbourHub.astro):
  // near enough to the new theme's picture for the page to change all at once.
  let drawnTheme = document.documentElement.dataset.theme;
  const themeWatch = new MutationObserver(() => {
    root.toggleAttribute("data-harbour-stale", document.documentElement.dataset.theme !== drawnTheme);
    if (composition) endEntrance(performance.now());
    recolour?.abort();
    const job = (recolour = new AbortController());
    void (async () => {
      await pause();
      if (job.signal.aborted || destroyed) return;
      const palette = readPalette(root, accentValues);
      const slices: number[] = [];
      const done = await sliced(colourLayers(layers, world, palette, context), job.signal, slices);
      if (done === null || job.signal.aborted || destroyed) return;
      recolour = null;
      themeSlice = Math.max(themeSlice, ...slices);
      for (const star of stars) {
        const mark = markOfStar.get(star.slot.id);
        if (mark) star.accent = palette.accents[mark.id] ?? palette.ink;
      }
      relight();
      for (const glow of glows) glow.shown = -1;
      // The new frame and the end of the negative in the same task: no frame shows one without the other.
      drawnTheme = document.documentElement.dataset.theme;
      root.removeAttribute("data-harbour-stale");
      draw();
      dirty = true;
      wake();
    })();
  });
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  atEnd(() => {
    themeWatch.disconnect();
    recolour?.abort();
  });
  atEnd(onLanguageChange(measureMarks));
  // The labels' widths change once the webfont is in.
  void document.fonts?.ready.then(() => {
    if (!destroyed) measureMarks();
  });

  // The art unit is whole device pixels: a move to a screen of another density refits it (a zoom resizes
  // the stage, which the observer below sees). The query for the current density stops matching then.
  let density: MediaQueryList | null = null;
  const watchDensity = () => {
    density?.removeEventListener("change", onDensity);
    density = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    density.addEventListener("change", onDensity, options);
  };
  const onDensity = () => {
    fit();
    watchDensity();
  };
  watchDensity();

  const resize = new ResizeObserver(() => fit());
  resize.observe(stage);
  atEnd(() => resize.disconnect());

  document.addEventListener("visibilitychange", () => (document.hidden ? sleep() : wake()), options);
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    if (onScreen) wake();
    else sleep();
  });
  visibility.observe(root);
  atEnd(() => visibility.disconnect());

  // --- The probe ------------------------------------------------------------------------------------
  // The test probe: only in the Playwright build (astro build --mode test, see playwright.config.ts);
  // a production build drops it with the condition.
  if (import.meta.env.MODE === "test") {
    atEnd(() => delete root.harbourProbe);
    root.harbourProbe = {
      state: () => ({
        observatory: { x: observatory.x, y: observatory.y, mode: observatory.mode },
        lighthouse: { angle: lighthouseAngle() },
        camera: { ...camera },
        range: { ...range },
        cameraMoving: cameraTween !== null || coast !== 0 || pan.active,
        motion,
        paused,
        ticking,
        time: ambient,
        lit: marks.filter((m) => m.lit).map((m) => m.id),
        armed: armed?.id ?? null,
        opening: opening?.mark.id ?? null,
        wipe: wipe.progress,
        frames: stats.frames,
        scriptMs: { average: stats.frames ? stats.total / stats.frames : 0, max: stats.max, over4: stats.over4 },
        entrance: { phase: entrance, ms: entranceMs },
        mountMs,
        longestSlice,
        recolouring: recolour !== null,
        themeSlice,
        colourReads: colourReads.count,
      }),
      zoneAt(clientX, clientY) {
        const p = worldAt(clientX, clientY);
        return p ? ZONE_NAMES[zoneOf(p)] ?? null : null;
      },
      clientOf(zone, fx, fy) {
        const want = ZONE_NAMES.indexOf(zone);
        const rect = stage.getBoundingClientRect();
        const links = marks.map((m) => m.link.getBoundingClientRect());
        const goal = { x: camera.x + camera.cols * fx, y: camera.y + Math.min(camera.rows, rect.height / camera.unit) * fy };
        let best: Point | null = null, bestD = Infinity;
        for (let y = camera.y + 2; y < camera.y + rect.height / camera.unit - 2; y += 2) {
          for (let x = camera.x + 2; x < camera.x + rect.width / camera.unit - 2; x += 2) {
            if (world.zones[y * WORLD.width + x] !== want) continue;
            const d = Math.hypot(x - goal.x, y - goal.y);
            if (d >= bestD) continue;
            const c = { x: rect.left + origin.x + (x + 0.5 - camera.x) * camera.unit, y: rect.top + origin.y + (y + 0.5 - camera.y) * camera.unit };
            if (links.some((l) => c.x > l.left - 4 && c.x < l.right + 4 && c.y > l.top - 4 && c.y < l.bottom + 4)) continue;
            best = c;
            bestD = d;
          }
        }
        return best;
      },
      windowsOn: (owner) => {
        const mine = world.windows.map((w, i) => [w, i] as const).filter(([w]) => w.owner === owner);
        const lit = houses.some(({ mark, glow }) => mark.lot!.id === owner && glow.shown > 0);
        return { on: mine.filter(([, i]) => windowsOn[i] || lit).length, total: mine.length };
      },
      houseLight(owner) {
        const house = houses.find(({ mark }) => mark.lot!.id === owner);
        return house ? { strength: houseStrength(house), repaints: house.repaints } : null;
      },
      worldAt,
      beams: () => structuredClone({ observatory: skySpot(), lighthouse: seaBeam() }),
      turnTo(angle) {
        sweep = wrapAngle(angle - LIGHTHOUSE_BEAM.rest);
        dirty = true;
        wake();
      },
      holdEntrance(ms) {
        if (ms !== null && !entering()) arrive();
        entranceHeld = ms;
        dirty = true;
        wake();
      },
      holdOpening(share) {
        if (share === null) opening?.timeline?.play();
        else opening?.timeline?.pause().progress(share);
        dirty = true;
        wake();
      },
      colourAt(point) {
        const x = Math.floor(point.x) - camera.x, y = Math.floor(point.y) - camera.y;
        if (x < 0 || y < 0 || x >= camera.cols || y >= camera.rows) return null;
        const [r, g, b, a] = context.getImageData(x, y, 1, 1).data;
        // (Bare paper is the page's own, under the canvas.)
        return a ? `${r},${g},${b}` : layers.palette.paper.match(/\d+/g)!.slice(0, 3).join();
      },
      toClient(point) {
        const rect = stage.getBoundingClientRect();
        return { x: rect.left + origin.x + (point.x - camera.x) * camera.unit, y: rect.top + origin.y + (point.y - camera.y) * camera.unit };
      },
      resetStats() {
        stats.frames = stats.total = stats.max = stats.over4 = 0;
      },
    };
  }

  fit();
  // A link focused while the scene was being painted.
  focused = markOf(document.activeElement);
  if (focused) {
    focused.link.setAttribute("data-focus", "");
    if (focused.star) observatory.focus(focused.star);
    reveal(focused);
    showHouse();
  }
  if (entrance === "waiting") {
    if (focused) endEntrance(performance.now());
    else arrive();
  }
  ready = true;
  root.setAttribute("data-harbour-live", "");
  root.dataset.harbourTickers = String(tickers);

  // The browser keeps the page as it was left, and brings it back like that (its back/forward cache): it is
  // an arrival as any other. The town goes as the page does, so as not to be seen first; a star it was
  // left through is closed again.
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) return;
    callOff();
    if (!motion || entrance === "dark" || recolour) return;
    if (entering()) endEntrance(performance.now());
    // (A view on the move would end the entrance too.)
    const moving = cameraTween !== null;
    stopCamera();
    if (moving) setCameraX(homeX);
    arrive();
  }, options);
  window.addEventListener("pageshow", (event) => event.persisted && wake(), options);
  if (lamps) {
    void lamps.then(() => {
      if (destroyed || entrance !== "dark") return;
      entrance = "waiting";
      peek(PEEK_LAMPS);
      wake();
    });
  } else if (entrance === "none") peek(PEEK_AFTER);
  wake();

  return {
    root,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      callOff();
      if (!recolour) keepLayers(layers);
      lifecycle.abort();
    },
  };
}
