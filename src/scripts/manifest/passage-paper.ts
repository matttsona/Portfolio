// The page dithers out under paper: from a manifesto's text to its story, from any page to the home, and between the
// course's pages, where the paper opens again over the new one (learn/course-passage.ts). Two things may be added:
// - a light in the page being left, which covers it in place of the paper (hub/harbour/opening.ts);
// - something that goes from one page to the other over the paper: a title (learn/title-flight.ts).
import type { TransitionBeforePreparationEvent } from "astro:transitions/client";
import type { Sweep } from "../paper-cover";
import { placeAgain } from "../scroll-memory";
import { BAND, gate, LONGEST, PATIENCE, SEEN, SETTLING, settledPage, stage, type Passage } from "./passage-stage";

/** The new page takes over with the last of the old one still going: there is no empty page between the two. */
const COVERED = 0.9;
/** The same where the paper opens again, and the page is swapped with it as it is then; the first of the new page is there as soon as it is. */
const CHANGE = 0.78, FIRST = 1.2;
/** With the new page still on its way, this much of the paper is laid; then, slower and slower (in so many seconds), up to that much and no more: there is always something to see, and something that moves. */
const WAITING = 0.5, MOST = 0.7, PATIENT = 1.6;

/** What covers the page being left by itself. */
export interface Light {
  /** The new page has arrived: it may cover all of it. */
  arrived(): void;
  covered(): boolean;
  /** The passage is over, however it went. */
  release(): void;
}

/** What goes over the paper, from one page to the other. */
export interface Traveller {
  readonly element: HTMLElement;
  /** A frame of its way. */
  tick(seconds: number): void;
  /** The new page is there, laid out. */
  land(): void;
  /** The paper is not to open below this (px of the viewport): what it goes over stays covered. (It opens from the top down.) */
  readonly clear: number;
  readonly landed: boolean;
  release(): void;
}

export interface Paper {
  /** Seconds: the page going. */
  covers: number;
  /** Seconds: the new page coming, from under the paper. Without it, it is simply there, and composes itself. */
  opens?: number;
  /** The way of the front: from the bottom up (1), or from the top down (-1). */
  way?: Sweep;
  /** px of the viewport: what is over it is the same on both pages, and is not covered. */
  from?: number;
  /** The page is out of sight already, and stays so. */
  hidden?: boolean;
  /** What the page to come needs, besides itself, and how long it is waited for (ms). */
  next?: { ready: Promise<void>; most: number };
  light?: Light;
  traveller?: Traveller;
  /** It is over, however it went. */
  over?(): void;
}

export function underPaper(event: TransitionBeforePreparationEvent, { covers, opens, way = 1, from, hidden = false, next, light, traveller, over }: Paper): Passage {
  let state: "covering" | "arriving" | "opening" = "covering";
  let phase = hidden ? 1 : 0, arrived = false, waited = 0, late = 0;
  const lay = () => set.cover.sweep(set.paper, phase, way, (set.view.bottom - set.view.top) * BAND);

  /** The phase with its front at the traveller's heels. */
  const mostOpen = () => {
    const { top, bottom } = set.view;
    return traveller ? 1 + Math.max(0, Math.min(1, (traveller.clear - top) / ((bottom - top) * (1 + BAND)))) : 2;
  };

  const seen = (y: number) => {
    const { top, bottom } = set.view, band = (bottom - top) * BAND, run = (phase - 1) * (bottom - top + band);
    return run - (way === 1 ? bottom - y : y - top) >= band * SEEN;
  };

  const tick = (passed: number) => {
    traveller?.tick(passed);
    if (state === "covering") {
      if (opens && !light && arrived && phase >= CHANGE) return set.open();
      const before = phase;
      if (!arrived && phase >= WAITING) late += passed;
      if (!light) phase = Math.min(arrived ? 1 : Math.max(phase, MOST - (MOST - WAITING) * Math.exp(-late / PATIENT)), phase + passed / covers);
      if (phase !== before) lay();
      if (arrived && (light ? light.covered() : !opens && phase >= COVERED)) set.open();
      return;
    }
    if (state === "arriving") {
      waited += passed;
      if (settledPage() || waited * 1000 >= SETTLING) come();
      return;
    }
    if (phase < 2) {
      phase = Math.max(phase, Math.min(phase + passed / opens!, mostOpen()));
      lay();
    }
    if (phase === 2 && (traveller?.landed ?? true)) set.end();
  };
  /** The new page stands where it will stay. */
  const come = () => {
    state = "opening";
    // (Put back where it was left before its styles were in: the traveller is about to look for its place.)
    placeAgain();
    traveller?.land();
    phase = Math.min(FIRST, mostOpen());
    lay();
  };

  const set = stage(event, tick, (y) => state === "arriving" || (state === "opening" && !seen(y)), () => {
    light?.release();
    traveller?.release();
    over?.();
  }, from);
  set.layer.append(set.cover.element);
  if (traveller) set.layer.append(traveller.element);
  if (!light) lay();
  // (Not made ready, the page sees to itself. Caught here: the page may never come to ask.)
  const more = next && Promise.race([next.ready, new Promise((done) => setTimeout(done, next.most))]).catch((error) => console.error(error));
  const here = () => {
    arrived = true;
    light?.arrived();
  };
  gate(event, set, (page) => {
    if (!page) return set.end();
    if (more) void more.then(here);
    else here();
  });
  // (The paper's own way out in the styles is counted from here too: a page this late comes without it.)
  set.limit(PATIENCE, set.end);
  set.begin();
  return {
    beforeSwap() {
      if (!opens) return;
      state = "arriving";
      phase = 1;
      lay();
      set.limit(LONGEST, set.end);
    },
    // With its styles there, no frame shows only paper.
    afterSwap: () => (!opens ? set.end() : settledPage() && come()),
  };
}
