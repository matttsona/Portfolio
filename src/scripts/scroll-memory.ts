// The place in the page, kept in its history entry. These pages scroll inside main, which the browser and
// the router know nothing of: back and forward brought a page back at its top. The entry on screen carries
// the position (`pageScroll`, beside the router's and the site's own fields), written when the scroll comes
// to rest, now and then while it moves, and before the entry is left; app.ts puts it back after a
// traversal's swap, with no animation.
// An About entry opened over the page carries it too, for the day it is returned to from elsewhere.
import { landmarkAt, placeOfLandmark } from "./learn/place";
import { fragmentTarget, jumpOf, offsetOf } from "./manifest/jump";
import type { PageFeature } from "./page-features";

const KEY = "pageScroll";
/** The scroll has come to rest after this long (ms) without moving. */
const REST = 150;
/** While it moves, at most one write in this time (ms): Safari allows 100 in 30 s. */
const WHILE = 500;

const pageScroller = () => document.querySelector<HTMLElement>("[data-page-scroller]");
/** The page the position is written for: the one mounted, not the one a traversal is already going to. */
let page: string | undefined;

/** Where the page is, and how tall: in the other language, or on another screen, the same share of it.
 *  In a lesson of the course also which landmark comes next, and how far below. */
type Place = [top: number, height: number, landmark?: number, distance?: number];
const placeIn = (state: unknown): Place | null => {
  const place: unknown = (state as Record<string, unknown> | null)?.[KEY];
  return Array.isArray(place) && (place.length === 2 || place.length === 4) && place.every(Number.isFinite) ? (place as Place) : null;
};

/** Writes the position in the entry on screen, if it is this page's (an entry without state is not ours to give one). */
export function rememberScroll(): void {
  const scroller = pageScroller();
  if (!scroller || page === undefined || location.pathname !== page || history.state === null) return;
  // (In the middle of a jump, where it is going: that is the place the address names.)
  const top = Math.round(jumpOf(scroller)?.to ?? scroller.scrollTop), before = placeIn(history.state);
  const place: Place = [top, scroller.scrollHeight, ...(landmarkAt(scroller, top) ?? [])];
  if (before ? before.join() === place.join() : top === 0) return;
  history.replaceState({ ...history.state, [KEY]: place }, "", undefined);
}

/** Puts the page back where its entry says, or else at the fragment's target. */
export function restoreScroll(): void {
  const scroller = pageScroller();
  if (!scroller) return;
  const place = placeIn(history.state), target = fragmentTarget(location.hash);
  if (!place && !(target && scroller.contains(target))) return;
  const put = (): void => {
    const height = scroller.scrollHeight;
    const landmark = place?.length === 4 ? placeOfLandmark(scroller, place[2]!, place[3]!) : null;
    scroller.scrollTop = !place ? offsetOf(scroller, target!) : (landmark ?? (place[1] === height ? place[0] : (place[0] / place[1]) * height));
  };
  keepScroll(scroller, put);
}

/** Where the entry in the address bar was left (px): on a traversal, before the page has changed, the one it goes to. */
export const keptTop = (): number => placeIn(history.state)?.[0] ?? 0;

/** The styles and the fonts of a page just swapped in may still be on their way: the place is kept meanwhile. */
const KEEP = 2000;
let letGo: (() => void) | undefined;
let putAgain: (() => void) | undefined;

/** The page's styles have just come in: in its place at once, for who is about to measure where things are in it. */
export const placeAgain = (): void => putAgain?.();

/** Puts the page in a place, and again while it is still being laid out; the reader's first move lets it go. */
export function keepScroll(scroller: HTMLElement, put: () => void): void {
  letGo?.();
  put();
  const lifecycle = new AbortController();
  // (Whatever the position is by then: the browser's own scroll anchoring moves it as the height changes.
  // The reader's moves all begin with one of the events below.)
  const resizes = new ResizeObserver(put);
  const timer = window.setTimeout(() => letGo?.(), KEEP);
  putAgain = put;
  letGo = () => {
    letGo = putAgain = undefined;
    clearTimeout(timer);
    lifecycle.abort();
    resizes.disconnect();
  };
  for (const type of ["wheel", "touchstart", "keydown", "pointerdown"] as const) {
    window.addEventListener(type, () => letGo?.(), { capture: true, passive: true, signal: lifecycle.signal });
  }
  for (const child of scroller.children) resizes.observe(child);
}

/** A document loaded again (reload, back from another site): the same. */
export function restoreScrollOnLoad(): void {
  const [load] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if ((load?.type === "reload" || load?.type === "back_forward") && placeIn(history.state)) restoreScroll();
}

export function mountScrollMemory(scroller: HTMLElement): PageFeature {
  let timer = 0, written = -Infinity;
  const write = () => {
    written = performance.now();
    rememberScroll();
  };
  // (On an About entry, the page it was opened over.)
  const under: unknown = history.state?.aboutUnder;
  page = typeof under === "string" ? under : location.pathname;
  const onScroll = () => {
    clearTimeout(timer);
    timer = window.setTimeout(write, REST);
    // Back in the middle of a long movement: the entry is left without a word, and at most this much is lost.
    if (performance.now() - written >= WHILE) write();
  };
  scroller.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pagehide", rememberScroll);
  return {
    root: scroller,
    destroy() {
      clearTimeout(timer);
      letGo?.();
      page = undefined;
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", rememberScroll);
    },
  };
}
