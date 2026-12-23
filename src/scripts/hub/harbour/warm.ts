// The harbour made ready before it is needed. Painting its world and colouring its layers is half a second
// of work, two on a slow phone: done as the scene mounts, it was half a second of empty page on the way to
// the home, just where the arrival should be seen. So it is all done in the idle moments of any other
// page (warmHarbour), and what is still missing while the page being left goes (readyHarbour).
// Both are works in steps that anyone may carry on from where they were: the scene, when it comes, does the
// rest. The layers outlive their scene, for the next one: one set, whatever the visits.
import { paintWorldSteps, type WorldPicture } from "./art/paint-world";
import { buildLayers, colourLayers, readPalette, type Layers, type Palette } from "./layers";
import { isBusy, isMoving } from "../../page-busy";

/** A slice of the work (ms), between two breaths; and with the visitor waiting for it. */
const SLICE = 6, URGENT = 12;
/** A page has this long (ms) to itself first. */
const LATER = 1000;
/** Idle time a step may need (ms). */
const SPARE = 3;
/** Where the browser cannot tell when it is idle: a slice this often (ms); and where a scene moves, which any slice may make late by a frame (page-busy.ts). */
const OFTEN = 60, SELDOM = 150;
/** The page has scrolled within this time (ms), or is busy (page-busy.ts): its reader comes first. */
const QUIET = 300;

let painting: Generator<void, WorldPicture, void> | null = null;

/** The world, painted in steps (at once when it is there: paint-world.ts keeps it). */
export function* worldSteps(): Generator<void, WorldPicture, void> {
  for (;;) {
    painting ??= paintWorldSteps();
    let step: IteratorResult<void, WorldPicture>;
    try {
      step = painting.next();
    } catch (error) {
      painting = null;
      throw error;
    }
    if (step.done) {
      painting = null;
      return step.value;
    }
    yield;
  }
}

/** The last scene's layers, when it gave them back whole. */
let kept: Layers | null = null;
let colouring: { palette: Palette; steps: Generator<void, Layers, void> } | null = null;

/** The layers' own colours (the stars' are only drawn with). */
const samePaint = (a: Palette, b: Palette) => a.paper === b.paper && a.ink === b.ink && a.warm === b.warm;

function* paintLayers(world: WorldPicture, palette: Palette, context: CanvasRenderingContext2D, last: Layers | null): Generator<void, Layers, void> {
  if (!last) return yield* buildLayers(world, palette, context);
  if (!samePaint(last.palette, palette)) yield* colourLayers(last, world, palette, context);
  return last;
}

/** The layers in a palette, in steps: the kept ones when they are there, painted again only for another theme. */
export function* layerSteps(world: WorldPicture, palette: Palette, context: CanvasRenderingContext2D): Generator<void, Layers, void> {
  for (;;) {
    if (!colouring || !samePaint(colouring.palette, palette)) {
      colouring = { palette, steps: paintLayers(world, palette, context, kept) };
      kept = null;
    }
    let step: IteratorResult<void, Layers>;
    try {
      step = colouring.steps.next();
    } catch (error) {
      colouring = null;
      throw error;
    }
    if (step.done) {
      colouring = null;
      step.value.palette = palette;
      return step.value;
    }
    yield;
  }
}

/** A scene is done with its layers, which are whole. */
export function keepLayers(layers: Layers): void {
  kept = layers;
}

const harbour = () => document.querySelector("[data-harbour]") !== null;

/** One at a time works ahead: who comes last goes on, the one before stops, and so do both for a scene. */
let turn = 0;
function working(): () => boolean {
  const mine = ++turn;
  return () => mine === turn && !harbour();
}

/** All that a scene will need, in the colours of the page that is there. */
function* everything(): Generator<void, void, void> {
  const world = yield* worldSteps();
  const context = document.createElement("canvas").getContext("2d");
  if (context) keepLayers(yield* layerSteps(world, readPalette(document.body), context));
}

/** The home is where the visitor is going: what is missing is made at once, until `signal` or the scene itself. */
export async function readyHarbour(signal: AbortSignal): Promise<void> {
  const steps = everything(), goesOn = working();
  for (;;) {
    const until = performance.now() + URGENT;
    do if (steps.next().done) return;
    while (performance.now() < until);
    // (A timer, not a yield that comes back first: frames are drawn, the page is fetched.)
    await new Promise((resolve) => setTimeout(resolve));
    if (signal.aborted || !goesOn()) return;
  }
}

/** A page without the harbour has come: the next one is made ready while nothing else happens. */
export function warmHarbour(): void {
  if (harbour()) return;
  const steps = everything(), goesOn = working(), lifecycle = new AbortController();
  let scrolled = -Infinity;
  document.addEventListener("scroll", () => (scrolled = performance.now()), { capture: true, passive: true, signal: lifecycle.signal });
  const paint = (idle?: IdleDeadline) => {
    // (The home may have come meanwhile, and sees to it at its own pace.)
    if (!goesOn()) return lifecycle.abort();
    if (isBusy() || performance.now() - scrolled < QUIET) return next();
    const until = performance.now() + SLICE;
    let done: boolean | undefined;
    try {
      do done = steps.next().done;
      while (!done && (idle ? idle.timeRemaining() > SPARE : performance.now() < until));
    } finally {
      if (done !== false) lifecycle.abort();
    }
    if (!done) next();
  };
  const next = () => {
    // Not between two frames of a scroll, however idle.
    const wait = isBusy() ? QUIET : QUIET - (performance.now() - scrolled);
    if (wait > 0) setTimeout(next, wait);
    else if ("requestIdleCallback" in window) window.requestIdleCallback(paint);
    else setTimeout(paint, isMoving() ? SELDOM : OFTEN);
  };
  setTimeout(next, LATER);
}
