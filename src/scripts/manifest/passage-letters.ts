// From a manifesto's story to its text (spec 2026-12-21): the symbol slows down and its letters come loose, from the
// edge inwards; the line and the link have left first. With the letters in the air the page is swapped, under paper;
// they settle where the same letters stand in the text on screen (letters.ts), and the paper opens over them from the
// top down, onto the same letters in the same place. Until the page arrives they hang there; if it does not, they go
// back into the symbol.
import type { TransitionBeforePreparationEvent } from "astro:transitions/client";
import { landed, Letters, LOOSE } from "./letters";
import { BAND, clamp01, gate, LONGEST, PATIENCE, scrollerNow, SEEN, SETTLING, settledPage, stage, type Passage } from "./passage-stage";
import { holdSymbol } from "./symbol/symbol";

/** Seconds: the line, the link and the name leave the story. */
const FOOT = 0.18;
/** Seconds: the symbol's own movement comes to a stop. */
const SLOWING = 0.3;
/** Seconds: the paper starts to open over the text, when the first line has landed (its front then stays behind the others); and all of it is open. */
const OPEN = landed(0), OPENING = 0.3;
/** Letters going back into the symbol are this much faster than they left it. */
const RETURN = 1.6;

export function toText(event: TransitionBeforePreparationEvent, story: HTMLElement): Passage | null {
  const hold = holdSymbol(story);
  if (!hold) return null;
  const leaving = Array.from(story.querySelectorAll<HTMLElement>(".tag, [data-story-line], [data-read-cta]"));
  const ink = leaving.map((element) => Number(getComputedStyle(element).opacity));
  let state: "leaving" | "back" | "arriving" | "found" | "landing" = "leaving";
  /** Since the letters began to leave the symbol; since they know where to go. */
  let time = 0, since = 0, turned = 0, waited = 0, gathered = false, shown = false;

  const foot = () => leaving.forEach((element, i) => {
    const gone = clamp01(time / FOOT);
    element.style.opacity = String(ink[i] * (1 - gone));
    element.style.transform = `translateY(${8 * gone * gone}px)`;
  });
  const back = () => {
    if (state !== "leaving") return;
    state = "back";
    letters.still();
    // The page may still come: it is shown without ceremony.
    set.open();
    time = turned = Math.min(time, LOOSE + 0.45);
  };

  const tick = (seconds: number) => {
    if (state === "leaving") {
      if (!gathered) {
        gathered = true;
        return letters.gather();
      }
      const hanging = time > LOOSE + 0.5;
      time += seconds;
      if (hanging) return; // The sheets sway by themselves.
      // (Not both in the first frame, the dearest: the first letters still lie on themselves.)
      if (time > seconds) letters.drawPicture(time, seconds * Math.max(0, 1 - time / SLOWING));
      letters.draw(time, -1);
      foot();
      if (time >= LOOSE) set.open();
      if (time >= LOOSE / 2) letters.sway();
    } else if (state === "back") {
      time -= seconds * RETURN;
      if (time <= 0) return set.end();
      letters.drawPicture(time, 0);
      letters.draw(time, -1, undefined, time / turned);
      foot();
    } else if (state === "arriving") {
      waited += seconds * 1000;
      // The new page's first frame is long already; the letters' work comes after it, a part in each frame.
      if (!shown) return void (shown = true);
      if (!settledPage() && waited < SETTLING) return;
      letters.find(scrollerNow()!);
      state = "found";
    } else if (state === "found") {
      letters.settle();
      letters.draw(time, since);
      state = "landing";
    } else {
      time += seconds;
      since += seconds;
      // Moved when the first lines are already read as text: there is nothing left to pretend.
      if (letters.follow() && since > landed(0)) return set.end();
      const { top, bottom } = set.view, band = (bottom - top) * BAND, open = clamp01((since - OPEN) / OPENING);
      if (open) set.cover.sweep(set.paper, 1 + open, -1, band);
      if (open === 1) return set.end();
      letters.draw(time, since, open ? { front: top + open * (bottom - top + band), band } : undefined);
    }
  };

  let letters: Letters;
  const covered = (y: number) => {
    if (state !== "landing") return state === "arriving" || state === "found";
    const { top, bottom } = set.view, band = (bottom - top) * BAND;
    return since < OPEN || clamp01((since - OPEN) / OPENING) * (bottom - top + band) - (y - top) < band * SEEN;
  };
  const set = stage(event, tick, covered, () => {
    for (const { style } of leaving) style.opacity = style.transform = "";
    letters?.destroy();
    hold.release();
  });
  letters = new Letters(hold, set.view);
  set.layer.append(...letters.elements);
  gate(event, set, (arrived) => arrived || back());
  set.limit(PATIENCE, back);
  set.begin();

  return {
    beforeSwap({ newDocument }) {
      if (state !== "leaving" || !newDocument.querySelector("[data-reading]")) return set.end();
      state = "arriving";
      set.layer.prepend(set.cover.element);
      set.cover.sweep(set.paper, 1, -1, 1);
      set.limit(LONGEST, set.end);
    },
    afterSwap() {},
  };
}
