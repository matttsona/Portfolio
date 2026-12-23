// The way between two pages: between a manifesto's story and its text (spec 2026-12-21), from any page to the home
// (spec 2026-12-22), and between the home, the course's index and its lessons (spec 2026-12-23). Only through the
// router, only with motion allowed; app.ts calls it at the router's steps. Here it is only chosen:
//
// - Story to text: the symbol's letters become the text (passage-letters.ts).
// - Text to story: the text dithers out, the symbol composes itself, faster than on a first arrival.
// - Any page to the home: the page dithers out, and the town composes itself (hub/harbour/arrival.ts). What
//   the town still needs is painted meanwhile (hub/harbour/warm.ts).
// - The home to the page of one of its houses: the house's light spreads over the town (hub/harbour/opening.ts), and
//   the page composes itself from the top down.
// - To a page of the course: learn/course-passage.ts. (The last three under paper: passage-paper.ts.)
//
// The reader comes first: a click, a key, the wheel, a finger that scrolls or any other navigation end it
// at once, and what is left is the page as it is without it. So does anything that fails. A tap on the page
// while it is still covered does only that: nobody can mean a link that has not been seen (passage-stage.ts).
import type { TransitionBeforePreparationEvent, TransitionBeforeSwapEvent } from "astro:transitions/client";
import { isHomePath } from "../../config/routes";
import { openHouse } from "../hub/harbour/opening";
import { readyHarbour } from "../hub/harbour/warm";
import { markLessonLeft, toCourse } from "../learn/course-passage";
import { MOTION_OK } from "./motion";
import { toText } from "./passage-letters";
import { underPaper } from "./passage-paper";
import { endPassage, guarded, run, runningPassage } from "./passage-stage";

export { endPassage };

/** Seconds: the text going, on the way back to the story; any page, on the way to the home. */
const BACK = 0.25, LEAVE = 0.2;
/** A town still to be painted is waited for this long (ms), under the paper; then it goes on in its own page. */
const TOWN = 1200;
/** Seconds: a house's page coming, once its light has covered the town. */
const FROM_LIGHT = 0.3;
const path = (url: string) => url.replace(/\/+$/, "");

/**
 * astro:before-preparation: a navigation starts. Whatever was running ends; if there is a passage that way, it
 * begins. `hidden`: About covers the page, and closes before the page is changed.
 */
export function startPassage(event: TransitionBeforePreparationEvent, hidden = false): void {
  endPassage();
  if (!matchMedia(MOTION_OK).matches || document.hidden || document.documentElement.hasAttribute("data-intro")) return;
  // What is on screen, not event.from: under About, and on a traversal, the router's idea of it differs.
  const story = document.querySelector<HTMLElement>("[data-story-symbol]"), reading = document.querySelector<HTMLElement>("[data-reading]");
  const harbour = document.querySelector("[data-harbour]");
  const to = path(event.to.pathname);
  guarded(() => {
    if (isHomePath(to)) {
      if (!harbour) run(underPaper(event, { covers: LEAVE, hidden, next: { ready: readyHarbour(event.signal), most: TOWN } }));
    } else if (hidden) return;
    else if (story && to === `/manifest/${story.dataset.storySymbol}/read`) run(toText(event, story));
    else if (reading && to === `/manifest/${reading.dataset.reading}`) run(underPaper(event, { covers: BACK }));
    // (The visitor has paused the scene: it moves for nothing.)
    else if (harbour?.hasAttribute("data-harbour-still")) return;
    else {
      const light = harbour && openHouse(to);
      run(light ? underPaper(event, { covers: 0, opens: FROM_LIGHT, way: -1, light }) : toCourse(event, to));
    }
  });
}

/** astro:before-swap: the page is about to be replaced. */
export function passageBeforeSwap(event: TransitionBeforeSwapEvent): void {
  // Back from the text, with the passage or without: the symbol does not take its time again.
  // Nor does the town compose itself on the way from the home to the home (About's own route closing).
  if (document.querySelector("[data-harbour]")) event.newDocument.querySelector("[data-harbour]")?.setAttribute("data-arrival", "here");
  if (document.querySelector("[data-reading]")) event.newDocument.querySelector("[data-story-symbol]")?.setAttribute("data-arrival", "back");
  markLessonLeft(event.newDocument);
  guarded(() => runningPassage()?.beforeSwap(event));
}

/** astro:after-swap: the new page is there, in its place and mounted. */
export function passageAfterSwap(): void {
  guarded(() => runningPassage()?.afterSwap());
}
