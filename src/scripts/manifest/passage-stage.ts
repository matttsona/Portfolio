// What every way between two pages is made of (passage.ts chooses the way): one layer, on <html>, since the router
// replaces body; one callback on gsap.ticker; everything that ends it; and the wait for the page to come. Both the
// layer and the callback exist only while it runs.
import type { TransitionBeforePreparationEvent, TransitionBeforeSwapEvent } from "astro:transitions/client";
import { PaperCover, type Box } from "../paper-cover";
import { gsap, MOTION_OK } from "./motion";

/** A page that comes later than this (ms) finds nothing waiting for it: what had begun has been taken back. */
export const PATIENCE = 6000;
/** The new page is there, and this (ms) is the longest it can stay covered; its styles and fonts are waited for no longer than SETTLING. */
export const LONGEST = 2500, SETTLING = 600;
/** The dithered band, as a share of the page's height. */
export const BAND = 0.7;
/** Where the front has gone less than this much of its band past a place, nobody can have seen what a tap there would find. */
export const SEEN = 0.25;
/** A frame counts for no more than this (s): after a long one things go on from where they were. */
const FRAME = 1 / 24;
/** The second half of a double tap on a link, which on WebKit counts as a tap of its own: this soon (ms), this near the link (px). */
const AGAIN = 500, NEAR = 24;

/** Passages with a callback on the ticker, for the tests (`--mode test`); production drops it. */
function count(change: 1 | -1): void {
  if (import.meta.env.MODE !== "test") return;
  const held = window as { passageTickers?: number };
  held.passageTickers = (held.passageTickers ?? 0) + change;
}

export interface Passage {
  beforeSwap(event: TransitionBeforeSwapEvent): void;
  afterSwap(): void;
}

let running: Passage | null = null;
/** Ends the one there is; from its very first step, before it is `running`. */
let ending: (() => void) | null = null;

export const runningPassage = (): Passage | null => running;
/** (One that has ended while it was being made is over.) */
export function run(passage: Passage | null): void {
  running = ending ? passage : null;
}

/** Ends it where it is: the page on screen, whichever it is, is whole. */
export function endPassage(): void {
  ending?.();
}

/** An error costs the animation, and nothing else. */
export function guarded(run: () => void): void {
  try {
    run();
  } catch (error) {
    endPassage();
    console.error(error);
  }
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const scrollerNow = () => document.querySelector<HTMLElement>("[data-page-scroller]");

/**
 * A finger goes down on the page while it is still covered: whatever ends the passage meanwhile, the least
 * movement of that finger included, the click it may end in opens nothing. The next touch is another matter.
 */
function blindTap(): void {
  const over = new AbortController(), options = { signal: over.signal, capture: true } as const;
  window.addEventListener("pointerdown", () => over.abort(), options);
  window.addEventListener("click", (click) => {
    if (click.detail === 0) return; // from the keyboard
    over.abort();
    if (!(click.target instanceof Element && click.target.closest("main"))) return;
    click.preventDefault();
    click.stopPropagation();
  }, options);
}

export interface Stage {
  readonly layer: HTMLElement;
  /** The page's box between the grid's lines: the letters', inside the paper's, which is as wide as the screen. */
  readonly view: Box;
  readonly paper: Box;
  readonly cover: PaperCover;
  /** Resolves when the page may be swapped: when open() is called, or the passage ends. */
  readonly ready: Promise<void>;
  readonly ended: Promise<void>;
  open(): void;
  end(): void;
  /** Everything is in its place: the clock starts. */
  begin(): void;
  /** From now on this (ms) is the longest it may take before `late` is called. */
  limit(ms: number, late: () => void): void;
}

/**
 * The layer, the clock, and everything that ends a passage. `tick` gets the seconds since the last frame;
 * `covered`: the new page is there, and at this height (px of the viewport) nothing of it to be seen.
 * `from`: what is over this height is the same on both pages: it stays in sight, and answers.
 */
export function stage(event: TransitionBeforePreparationEvent, tick: (seconds: number) => void, covered: (y: number) => boolean, ended: () => void, from = 0): Stage {
  const lifecycle = new AbortController(), { signal } = lifecycle, options = { signal, capture: true, passive: true } as const;
  const layer = document.createElement("div");
  layer.className = "passage";
  layer.setAttribute("aria-hidden", "true");
  let open!: () => void, over!: () => void, timer = 0;
  const done = new Promise<void>((resolve) => (over = resolve));
  const ready = new Promise<void>((resolve) => (open = resolve));
  let native = () => {};

  const end = () => {
    if (signal.aborted) return;
    lifecycle.abort();
    clearTimeout(timer);
    gsap.ticker.remove(onTick);
    native();
    layer.remove();
    running = ending = null;
    ended();
    open();
    over();
  };
  const onTick = (_time: number, delta: number) => guarded(() => tick(Math.min(delta / 1000, FRAME)));
  ending = end;
  native = noViewTransition();

  const { left, right, top } = (scrollerNow() ?? document.querySelector("main") ?? document.body).getBoundingClientRect();
  // (Where main is as tall as the screen, as on the home, it begins under the navbar all the same. Whole px: the cells
  // of the paper and those of the letters on it fall together.)
  const under = document.querySelector(".navbar")?.getBoundingClientRect().bottom ?? 0;
  const view = { left: Math.floor(left), right: Math.ceil(right), top: Math.round(Math.max(top, under, from)), bottom: innerHeight };
  const stays = (y: number) => from > 0 && y < view.top, hidden = (y: number) => !stays(y) && covered(y);
  const paper = { ...view, left: 0, right: innerWidth };
  const cover = new PaperCover("passage__paper");

  const old = document.querySelector("main"), source = event.sourceElement ?? old?.querySelector("[data-read-cta]");
  // (A whole row may be the link.)
  const link = (source?.closest("[data-pressed-whole]") ?? source)?.getBoundingClientRect();
  window.addEventListener("click", (click) => {
    const main = click.target instanceof Element ? click.target.closest("main") : null;
    const plain = click.button === 0 && !(click.metaKey || click.ctrlKey || click.shiftKey || click.altKey);
    const tapped = click.detail > 0, { clientX: x, clientY: y } = click;
    const again = click.detail > 1 || (tapped && click.timeStamp - event.timeStamp < AGAIN && !!link
      && x > link.left - NEAR && x < link.right + NEAR && y > link.top - NEAR && y < link.bottom + NEAR);
    // The page being left answers no more: its link has been pressed, and on the way back the address is
    // already the other page's. Nor does the new one while it is covered, except to the keyboard. From then on,
    // and in the navbar always, a click does what it always does.
    const idle = !!main && (main === old ? plain && (again || !stays(y)) : tapped && hidden(y));
    if (idle) {
      click.preventDefault();
      click.stopPropagation();
    }
    // (The second half of a double click is not an answer to what the first has started.)
    if (!again || (main && !idle)) end();
  }, { signal, capture: true });
  window.addEventListener("keydown", (key) => !key.repeat && !["Shift", "Control", "Alt", "Meta"].includes(key.key) && end(), options);
  window.addEventListener("touchstart", (touch) => hidden(touch.touches?.[0]?.clientY ?? 0) && blindTap(), options);
  for (const type of ["wheel", "touchmove", "pagehide"] as const) window.addEventListener(type, end, options);
  // (Phones send one with nothing changed.)
  const size = () => `${innerWidth} ${innerHeight}`, laid = size();
  window.addEventListener("resize", () => size() !== laid && end(), options);
  document.addEventListener("visibilitychange", () => document.hidden && end(), options);
  matchMedia(MOTION_OK).addEventListener("change", end, { signal });
  // Superseded without a word to app.ts: a link to a place in the page.
  event.signal.addEventListener("abort", end, { signal });

  document.documentElement.append(layer);
  return {
    layer, view, paper, cover, ready, ended: done, open, end,
    begin() {
      gsap.ticker.add(onTick);
      count(1);
      signal.addEventListener("abort", () => count(-1));
    },
    limit(ms, late) {
      clearTimeout(timer);
      timer = window.setTimeout(() => guarded(late), ms);
    },
  };
}

/**
 * The router swaps the page inside a native view transition, which this site always skips (app.ts); but from
 * its start to the swap's end the browser shows a still. For this swap the router is given one that does
 * nothing, so that the layer goes on moving. Returns the way to undo it.
 */
function noViewTransition(): () => void {
  if (!("startViewTransition" in document)) return () => {};
  const own = document as { startViewTransition?: unknown };
  own.startViewTransition = (update: () => Promise<void>) => {
    const done = Promise.resolve().then(update);
    return { updateCallbackDone: done, ready: done, finished: done, skipTransition() {}, types: new Set() };
  };
  return () => delete own.startViewTransition;
}

/**
 * The type of a page still to be shown, the files of its rarer letters included (one "ł" is enough): coming
 * after the swap they would have the whole text laid out twice, in mid-passage.
 */
async function typeOf(page: Document): Promise<void> {
  const rare = [...new Set(page.querySelector("main")?.textContent?.match(/[^\u0000-\u00ff]/g))].join("");
  await Promise.allSettled([document.fonts?.load("400 1rem Lato", `a${rare}`), document.fonts?.load("700 1rem Lato")]);
}

/** Loads the page as the router would, and lets it be swapped only when the stage is ready. */
export function gate(event: TransitionBeforePreparationEvent, { ready, ended }: Stage, settled: (arrived: boolean) => void): void {
  const load = event.loader;
  event.loader = async () => {
    await load();
    // (Not a page the router can show: it leaves it to the browser.)
    if (!event.signal.aborted) settled(!event.defaultPrevented);
    // Its own load starts when the page it leaves is whole again: from then on WebKit draws no more frames.
    if (event.defaultPrevented) return ended;
    await Promise.race([typeOf(event.newDocument), ended, new Promise((done) => setTimeout(done, SETTLING))]);
    await ready;
    // It was a frame that said so: the swap is long enough by itself, without the rest of that frame's work.
    await new Promise((done) => setTimeout(done));
  };
}

/** The page's styles and fonts are all in: the text stands where it will stay. */
export const settledPage = () =>
  document.fonts?.status !== "loading" && Array.from(document.querySelectorAll<HTMLLinkElement>("link[rel='stylesheet']")).every((link) => link.sheet);
