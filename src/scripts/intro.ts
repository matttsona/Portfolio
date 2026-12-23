// The first load's intro, "dal carattere all'isola": the site builds itself before its visitor, through its
// two languages. A cursor blinks on the bare page; many hands write the picture in characters; the
// characters break into dots, down to the picture's own; the lamp comes on. On the home the picture is the
// harbour town, and what is under the last dot is the live scene itself (hub/harbour/scene.ts), which was
// painted meanwhile. On any other page it is a small lighthouse, and the page then comes out of the grain.
//
// The head's script decides whether it plays (intro-bootstrap.ts: once a session). One canvas over the
// page, .intro-cover, at the picture's own resolution, only ever drawn on where something changes. The page
// under it is complete all along, for the keyboard and for screen readers. A click, a key, the wheel or a
// touch scroll finishes it at once, and so does anything that goes wrong; if this file never runs, or its
// frames stall, intro.css takes the layer away.
//
// This file is on every page, for the harbour and to decide; the drawing (intro/) is only loaded to play.
import { loadGrain } from "./grain";
import type { Camera, Point } from "./hub/harbour/iso";

/** A page whose script comes later than this (ms) has kept its visitor waiting enough: no intro. */
const TOO_LATE = 1200;
/** The bare cover has to be playing by then (ms since it came up): soon after, intro.css uncovers the page, which must not be covered again. */
const LATEST = 1800;
/** Skipped, the cover thins out this fast (ms). */
const SKIP = 180;

/** Where the harbour's picture is going to be: the scene says so before it paints. */
export interface HarbourView {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  camera: Camera;
  /** The picture's corner in the stage (CSS px). */
  origin: Point;
}

/** What plays: called every frame with the time since the start (ms); true once the cover is all gone, "leave" to give up and thin it out. */
export type Play = (time: number) => boolean | "leave";
export interface Cover {
  canvas: HTMLCanvasElement;
  pen: CanvasRenderingContext2D;
  ink: string;
  paper: string;
  /** The lamp's light. */
  warm: string;
  /** The page's grain, for the paper. */
  grain: HTMLImageElement | null;
  /** From now on the pointer reaches the page: what shows can be used. */
  open: () => void;
}

const root = document.documentElement;
const home = document.getElementsByClassName("harbour");
let view: HarbourView | null = null;
/** The window's size that what plays is laid out for. */
let laid = "";
const size = () => `${innerWidth} ${innerHeight}`;
let light: () => void = () => {};
const lit = new Promise<void>((resolve) => (light = resolve));
let finish: () => void = () => {};

/** The harbour's scene is about to be painted there. */
export function introView(harbour: HarbourView): void {
  if (!root.hasAttribute("data-intro")) return;
  view = harbour;
  laid = size();
}

/**
 * For the harbour, as it goes live: when to light its lamps. Null without an intro on screen (the scene then
 * plays its own quick entrance); under the intro the scene waits there whole and dark, and the promise
 * resolves when the lamps' turn comes, or the intro ends.
 */
export function introLamp(): Promise<void> | null {
  return root.hasAttribute("data-intro") ? lit : null;
}

/** What it waits for will not come (the harbour's scene cannot be drawn): it ends, as at a click. */
export function endIntro(): void {
  finish();
}

/** The bare cover is up and the drawing's code on its way: long work should let it through. */
export function introWaiting(): boolean {
  return root.getAttribute("data-intro") === "waiting";
}

if (root.hasAttribute("data-intro")) play();
else light();

function play(): void {
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  let frame = 0;
  let cover: Cover | null = null;
  let skipping = false;
  let parts: { start: (cover: Cover) => Play; thinners: typeof import("./intro/dots").thinners; grain: HTMLImageElement | null } | null = null;

  const end = () => {
    if (signal.aborted) return;
    lifecycle.abort();
    cancelAnimationFrame(frame);
    cover?.canvas.remove();
    view = null;
    root.removeAttribute("data-intro");
    light();
  };
  const guard = (run: () => void) => {
    try {
      run();
    } catch (error) {
      // The page behind matters more: it is uncovered, and the harbour lights up.
      end();
      console.error(error);
    }
  };
  /** Frame after frame until `step` says it is over; its clock starts with the first, or at `started`. */
  const run = (step: Play, started = 0) => {
    cancelAnimationFrame(frame);
    const tick = (now: number) => guard(() => {
      if (signal.aborted) return;
      started ||= now;
      const over = step(now - started);
      if (over === "leave") skip();
      else if (over) end();
      else frame = requestAnimationFrame(tick);
    });
    frame = requestAnimationFrame(tick);
  };
  const skip = () => guard(() => {
    if (skipping) return;
    skipping = true;
    if (!cover) return end();
    const { canvas, pen } = cover, patterns = parts!.thinners(pen);
    cover.open();
    pen.globalCompositeOperation = "destination-out";
    let thinned = 0;
    light();
    run((time) => {
      for (; thinned < patterns.length && time >= (SKIP * thinned) / patterns.length; thinned++) {
        pen.fillStyle = patterns[thinned];
        pen.fillRect(0, 0, canvas.width, canvas.height);
      }
      return time >= SKIP;
    }, performance.now());
  });

  finish = skip;

  const heard = { signal, capture: true, passive: true } as const;
  for (const type of ["click", "keydown", "wheel", "touchmove"]) window.addEventListener(type, skip, heard);
  // (Phones send one as the page loads, with nothing changed. Before the cover is laid there is nothing to
  // redo, unless the harbour has already said where it is.)
  window.addEventListener("resize", () => laid && laid !== size() && skip(), { signal });
  document.addEventListener("astro:before-swap", end, { signal });
  document.addEventListener("visibilitychange", () => document.hidden && end(), { signal });
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", end, { signal });

  guard(() => {
    const plate = document.querySelector<HTMLElement>(".intro");
    // How long the bare cover has been up: its way out (intro.css) is an animation that started with it.
    const shown = Number(plate?.getAnimations()[0]?.currentTime ?? 0), entry = performance.now();
    if (!plate || document.hidden || shown > TOO_LATE) return end();
    // The drawing comes while the harbour mounts, right after this script, and says where it is.
    const here = home.length > 0;
    const drawing = here
      ? import("./intro/home").then(({ homeIntro }) => (made: Cover) => homeIntro(made, view!, light))
      : import("./intro/page").then(({ pageIntro }) => pageIntro);
    Promise.all([drawing, import("./intro/dots"), loadGrain()]).then(([start, { thinners }, grain]) => (parts = { start, thinners, grain }), (error) => {
      end();
      console.error(error);
    });
    let sequence: Play | null = null, made: Cover | null = null;
    run((time) => {
      if (sequence) return sequence(time);
      // (From here, not from the first frame, which a page being mounted can keep waiting.)
      if (shown + performance.now() - entry > LATEST) return true;
      if (!parts || (here && !view)) return false;
      // On a frame of its own: a slow processor has just mounted the page.
      if (!made) {
        const style = getComputedStyle(plate), canvas = document.createElement("canvas");
        canvas.className = "intro-cover";
        canvas.setAttribute("aria-hidden", "true");
        // Kept in memory: it is read back, and written in pieces, all along.
        const pen = canvas.getContext("2d", { willReadFrequently: true });
        if (!pen) return true;
        made = { canvas, pen, ink: style.color, paper: style.backgroundColor, warm: style.outlineColor, grain: parts.grain, open: () => plate.setAttribute("data-open", "") };
        return false;
      }
      const drawn = parts.start(made);
      cover = made;
      laid ||= size();
      plate.append(made.canvas);
      root.dataset.intro = "playing";
      const offset = time;
      sequence = (now) => drawn(now - offset);
      return sequence(time);
    });
  });
}
