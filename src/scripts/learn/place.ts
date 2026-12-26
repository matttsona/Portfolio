// Where the reader is in a lesson, for a switch of language and for the way back (scripts/scroll-memory.ts); and in the
// glossary, for a switch of language.
import type { Locale } from "@/i18n";
import { endVerdict } from "./kit/verdict-motion";

/** What both languages have in the same order (contents/learn/checks.ts). */
const MARKS = "h3, [data-demo], [data-exercise]";

// ---- A switch of language ----
//
// The two texts are not equally long, and the demos are drawn again in the new language just after the switch: what the
// reader is looking at is held where it is on screen until the page has come to rest. It is the drawing they have
// before them, or else the first block that begins in view.

/** The text's blocks. (Not what a demo writes by itself: only the language on screen has it.) */
const BLOCKS = `h4, p:not(.sr-only), li, dt, blockquote, pre, table, details, ${MARKS}, [data-demo-more]`;
const DRAWN = "[data-demo-stage] *, [data-demo-more] *";
/** The blocks with both languages inside them. */
const SHARED = "h1, h2, h3, p, li, dt, dd, section";
/** The page is held this long (ms), or until the reader moves it. */
const HOLD = 2000;

/** The same thing in either language. */
type Twins = (locale: Locale) => HTMLElement | null | undefined;
interface Look {
  twins: Twins;
  /** Where it is on screen, px. */
  top: number;
}
/** What the last switch kept: another one with the page still there keeps the same, and there and back is no way at all. */
const last = new WeakMap<HTMLElement, Look>();
let letGo: (() => void) | undefined;

const all = (root: HTMLElement, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
const alike = (one: HTMLElement[], two: HTMLElement[]) => one.length === two.length && one.every((el, i) => el.localName === two[i].localName);

function twinsIn(lesson: HTMLElement): { blocks: Twins[]; stages: Twins[] } {
  const blocks: Twins[] = [], stages: Twins[] = [];
  const pair = (it: HTMLElement, en: HTMLElement): Twins => (locale) => (locale === "en" ? en : it);
  // (Beside the text the contents stand still.)
  const toc = lesson.querySelector<HTMLElement>("nav.toc"), beside = toc && getComputedStyle(toc).position === "sticky";
  for (const el of all(lesson, SHARED)) if (!el.closest("[data-locale], [popover]") && !(beside && toc.contains(el))) blocks.push(pair(el, el));
  for (const it of all(lesson, '.body[data-locale="it"], h2[data-locale="it"], [data-report-words][data-locale="it"]')) {
    const en = it.nextElementSibling;
    if (!(en instanceof HTMLElement) || en.dataset.locale !== "en") continue;
    blocks.push(pair(it, en));
    for (const selector of [BLOCKS, MARKS]) {
      const [one, two] = [it, en].map((body) => all(body, selector).filter((el) => !el.matches(DRAWN)));
      if (!alike(one, two)) continue;
      one.forEach((el, i) => blocks.push(pair(el, two[i])));
      break;
    }
    const [one, two] = [it, en].map((body) => all(body, "[data-demo-stage]"));
    if (alike(one, two)) one.forEach((el, i) => stages.push(pair(el, two[i])));
  }
  return { blocks, stages };
}

/** What the reader is looking at in the lesson on screen; null elsewhere, and at the top of the page, which stays the top. */
function look(scroller: HTMLElement, locale: Locale): Look | null {
  const lesson = scroller.querySelector<HTMLElement>("[data-learn]");
  if (!lesson || scroller.scrollTop < 1) return null;
  const topOf = (twins: Twins) => twins(locale)?.getBoundingClientRect().top ?? NaN;
  const again = last.get(scroller);
  if (again && Math.abs(topOf(again.twins) - again.top) <= 2) return again;

  const { blocks, stages } = twinsIn(lesson), view = scroller.getBoundingClientRect(), before = view.top + view.height / 3;
  let first: Look | null = null, across: Look | null = null;
  for (const stage of stages) {
    for (const [i, canvas] of all(stage(locale)!, "canvas").entries()) {
      // (Its twin comes with the drawing; until then, the place it will be drawn in.)
      const twins: Twins = (locale) => stage(locale)!.querySelectorAll("canvas")[i] ?? stage(locale);
      const { top, bottom } = canvas.getBoundingClientRect();
      if (top <= before && bottom >= before) return { twins, top };
      blocks.push(twins);
    }
  }
  for (const twins of blocks) {
    const el = twins(locale)!;
    // (Not one inside a closed "Go deeper".)
    if (!el.getClientRects().length) continue;
    const { top, bottom } = el.getBoundingClientRect();
    if (top >= view.top - 1 && top < view.bottom && (!first || top < first.top)) first = { twins, top };
    if (top < view.top && bottom > view.top && (!across || top >= across.top)) across = { twins, top };
  }
  // In the middle of a long block, with the next one far down.
  return first && (first.top < view.top + view.height / 2 || !across) ? first : across;
}

/**
 * To be called before a switch of language: holds what the reader is looking at from the moment the function returned
 * is called, after it. `done` once the page is let go. Null where there is no lesson.
 */
export function holdLook(scroller: HTMLElement, from: Locale): ((to: Locale, done: () => void) => void) | null {
  letGo?.();
  // (Where things are, not where a motion shows them.)
  endVerdict();
  const kept = look(scroller, from);
  if (!kept) return null;
  last.set(scroller, kept);
  return (to, done) => {
    const life = new AbortController();
    let left = NaN;
    const put = () => {
      const limit = scroller.scrollHeight - scroller.clientHeight;
      // Somebody else has moved the page. (Shorter now, it may have had to give way by itself.)
      if (!scroller.isConnected || (Math.abs(scroller.scrollTop - left) > 1 && scroller.scrollTop < limit - 1)) return letGo?.();
      const el = kept.twins(to);
      if (!el?.getClientRects().length) return;
      scroller.scrollTop += el.getBoundingClientRect().top - kept.top;
      left = scroller.scrollTop;
    };
    // The first call comes before the switch is painted, with the demos drawn; the others as heights change.
    const resizes = new ResizeObserver(put);
    const timer = setTimeout(() => letGo?.(), HOLD);
    letGo = () => {
      letGo = undefined;
      clearTimeout(timer);
      life.abort();
      resizes.disconnect();
      done();
    };
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown"] as const) {
      window.addEventListener(type, () => letGo?.(), { capture: true, passive: true, signal: life.signal });
    }
    put();
    for (const el of [...scroller.children, ...all(scroller, "[data-learn] section")]) resizes.observe(el);
  };
}

// ---- In the glossary and in the formula sheet ----

/** From this width up every entry is whole (Lookup.astro). */
export const ROOMY = "(min-width: 768px)";

/**
 * The entry that stays where it is on screen while the language changes: the one the reader was led to or has opened, or
 * else the first one. `twin`: the same in the language on screen (the words of the glossary change places). Null at the
 * top of the page, which stays the top.
 */
export function heldEntry(scroller: HTMLElement): { element: HTMLElement; twin(): HTMLElement } | null {
  if (scroller.scrollTop < 1) return null;
  const view = scroller.getBoundingClientRect(), shown = (all: HTMLElement[]) => all.find((el) => el.getClientRects().length > 0);
  const seen = all(scroller, "[data-entry]").filter((el) => {
    const { top, bottom } = el.getBoundingClientRect();
    return bottom > view.top + 24 && top < view.bottom;
  });
  const element = seen.find((el) => el.matches(":target, [data-target]")) ?? (matchMedia(ROOMY).matches ? undefined : seen.find((el) => el.matches("details[open], :has(> details[open])"))) ?? seen[0];
  return element ? { element, twin: () => shown(all(scroller, `[data-entry="${CSS.escape(element.dataset.entry!)}"]`)) ?? element } : null;
}

// ---- The way back ----

// A demo is as tall as its drawing only once drawn, so the page that comes back is not as tall as the one that was
// left: the place is kept as a distance from what follows it.
const LANDMARKS = `section[data-chapter-n], [data-lesson-end], .body :is(${MARKS})`;
const landmarks = (scroller: HTMLElement): HTMLElement[] =>
  [...scroller.querySelectorAll<HTMLElement>("[data-learn]")].flatMap((lesson) =>
    [...lesson.querySelectorAll<HTMLElement>(LANDMARKS)].filter((el) => (el.closest<HTMLElement>("[data-locale]")?.dataset.locale ?? document.documentElement.lang) === document.documentElement.lang),
  );
const topIn = (scroller: HTMLElement, el: HTMLElement) => el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;

/** The first landmark at or below `top`, or else the last one, and how far below. Null outside a lesson. */
export function landmarkAt(scroller: HTMLElement, top: number): [index: number, distance: number] | null {
  let last: [number, number] | null = null;
  for (const [i, el] of landmarks(scroller).entries()) {
    // (Not one inside a closed "Go deeper".)
    if (!el.getClientRects().length) continue;
    last = [i, Math.round(topIn(scroller, el) - top)];
    if (last[1] >= 0) return last;
  }
  return last;
}

/** Where the page is when that landmark is that far below. */
export function placeOfLandmark(scroller: HTMLElement, index: number, distance: number): number | null {
  const el = landmarks(scroller)[index];
  return el?.getClientRects().length ? topIn(scroller, el) - distance : null;
}
