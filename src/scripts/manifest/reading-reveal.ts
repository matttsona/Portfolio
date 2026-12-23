// Reading page /manifest/<id>/read: the text is printed as the reader scrolls down to it (print.ts), a block
// or a title at a time, on its own clock, once its top is well inside the screen. Scrolled back down past the
// bottom edge, it is blank paper, to be printed again. This file decides which and when.
//
// What must never happen is text that stays hidden, so whole is the natural state of everything, and
// nothing is marked on it. A block is put away only while it is below the screen, in a band a view deep
// (WebKit crashed on the next page with all of the ~600 hidden), and from then on:
// - its top across the line: it comes in; already past the middle of the screen (a flick, a drag of the
//   rail, a jump): it is there at once;
// - the scroll at rest: whatever is on screen comes in, the line or not;
// - out of the band, focused, printed, in the other language, without motion: it is there.
// So the text on screen as the page opens, at an anchor, after a jump or under the letters that come from
// the story (passage.ts) has never been put away. Printed, a block has no style of its own.
import type { PageFeature } from "../page-features";
import { holdHeading, isHeadingHeld, readyHeading, showHeading, showHeadings } from "./heading-reveal";
import { jumpOf, onJump } from "./jump";
import { MOTION_OK, onLanguageChange, scrollerOf } from "./motion";
import { endPrint, hurryPrint, isPrinting, readyBlock, type Ready } from "./print";

/** What is printed line by line. */
const BLOCKS = [
  "[data-chapter-n] > :not(.body, h2)", // chapter label, summary, "in preparation"
  "[data-chapter-n] > .body > :not(h3, h4)", // paragraphs, lists, quotes, tables
  ".references li",
  ".about > :not(h2, h3)",
].join(", ");
/** The titles, whose letters come together. */
const TITLES = [
  "[data-chapter-n] > h2",
  "[data-chapter-n] > .body > :is(h3, h4)",
  ".references > h2",
  ".references .group > h3",
  ".about > :is(h2, h3)",
].join(", ");

/** How far below the screen a block is put away, in views. */
const BAND = 1;
/** It comes in when this share of the view is under its top; past the second, it is there at once. */
const LINE = 0.18, LATE = 0.5;
/** The scroll is at rest after this long (ms) without moving. */
const REST = 120;
/** Those that come in together do so from the top down: the wait from one to the next, and at most (s). */
const STEP = 0.12, STEPS = 0.36;
/** No more than this many at once: with another, the one that began first is there. (A fast scroll: it is nearly past.) */
const FEW = 4;
/** The page flies by at this speed (views a second) or more, for a few scroll events in a row: no signs, nobody could see them. */
const FLYING = 2.5, IN_A_ROW = 3;

export function mountReadingReveal(root: HTMLElement): PageFeature {
  const scroller = scrollerOf(root);
  if (!scroller || !("IntersectionObserver" in window)) return { root, destroy() {} };
  const motion = matchMedia(MOTION_OK), paper = matchMedia("print");
  const lifecycle = new AbortController();
  let stop: (() => void) | undefined;
  const sync = () => {
    const wanted = motion.matches && !paper.matches;
    if (wanted) stop ??= start(root, scroller);
    else {
      stop?.();
      stop = undefined;
    }
  };
  const again = () => {
    stop?.();
    stop = undefined;
    sync();
  };
  const options = { signal: lifecycle.signal };
  motion.addEventListener("change", sync, options);
  paper.addEventListener("change", sync, options);
  // (Printed: before the sheet is laid out. The media query's own change comes too late in some browsers.)
  window.addEventListener("beforeprint", () => {
    stop?.();
    stop = undefined;
  }, options);
  window.addEventListener("afterprint", sync, options);
  // The other language: another text, all of it whole.
  const stopLanguage = onLanguageChange(again);
  // Another width, other lines.
  let width = scroller.clientWidth;
  const resizes = new ResizeObserver(() => width !== (width = scroller.clientWidth) && again());
  resizes.observe(scroller);
  sync();
  return {
    root,
    destroy() {
      lifecycle.abort();
      stopLanguage();
      resizes.disconnect();
      stop?.();
    },
  };
}

function start(root: HTMLElement, scroller: HTMLElement): () => void {
  const titles = new Set(root.querySelectorAll<HTMLElement>(TITLES));
  /** In the band or on screen. */
  const near = new Set<HTMLElement>();
  /** Put away: blocks only, the titles know it by themselves. */
  const away = new Set<HTMLElement>();
  /** Being printed, at this file's word. */
  const coming = new Set<HTMLElement>();
  const lifecycle = new AbortController();
  let rest = 0;
  /** Where the scroll was and when, and how many events it has been flying for. */
  let was = scroller.scrollTop, then = 0, fast = 0;

  const isAway = (el: HTMLElement) => (titles.has(el) ? isHeadingHeld(el) : away.has(el));

  function show(el: HTMLElement): void {
    if (titles.has(el)) return showHeading(el);
    if (away.delete(el) || coming.delete(el)) endPrint(el);
  }
  function putAway(el: HTMLElement): void {
    // (Not under the reader's focus, wherever they have scrolled to.)
    if (el.contains(document.activeElement)) return;
    coming.delete(el);
    if (titles.has(el)) return holdHeading(el);
    endPrint(el);
    away.add(el);
    el.style.opacity = "0";
  }
  /** Whatever goes wrong with it, the text is there. */
  function safely<T>(el: HTMLElement, work: () => T): T | undefined {
    try {
      return work();
    } catch (error) {
      console.error(error);
      show(el);
      endPrint(el);
    }
  }
  /** From the top down, one a little after the other. */
  function bringIn(blocks: HTMLElement[]): void {
    const flying = fast >= IN_A_ROW;
    if (flying) for (const el of blocks) if (titles.has(el)) show(el);
    for (const el of [...coming, ...blocks].slice(0, -FEW)) show(el);
    blocks = blocks.slice(-FEW).filter(isAway);
    const ready = blocks.map((el): [HTMLElement, Ready | undefined] => [el, safely(el, () => (titles.has(el) ? readyHeading(el) : readyBlock(el, scroller, flying)))]);
    ready.forEach(([el, begin], i) => begin && safely(el, () => {
      away.delete(el);
      coming.add(el);
      begin(Math.min(STEPS, i * STEP));
    }));
  }

  /** Every block near the screen in the state its place asks for. All is measured first, then changed. */
  function place(resting = false): void {
    for (const el of coming) if (!isPrinting(el)) coming.delete(el);
    const view = scroller.getBoundingClientRect(), { bottom, height } = view;
    // (The title a jump lands on is the jump's.)
    const theirs = jumpOf(scroller)?.heading;
    const found = [...near].filter((el) => el !== theirs).map((el) => ({ el, top: el.getBoundingClientRect().top }));
    let waiting = false;
    const entering: { el: HTMLElement; top: number }[] = [];
    for (const { el, top } of found) {
      if (isAway(el)) {
        if (top < bottom - height * LATE) show(el);
        else if (top < bottom - (resting ? 0 : height * LINE)) entering.push({ el, top });
        else if (top < bottom) waiting = true;
      } else if (top >= bottom) putAway(el);
      else if (top < bottom - height * LATE && coming.has(el)) hurryPrint(el);
    }
    entering.sort((a, b) => a.top - b.top);
    bringIn(entering.map(({ el }) => el));
    clearTimeout(rest);
    if (waiting) rest = window.setTimeout(place, REST, true);
  }

  const band = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const el = target as HTMLElement;
      if (isIntersecting) near.add(el);
      else {
        near.delete(el);
        show(el);
      }
    }
    place();
  }, { root: scroller, rootMargin: `0px 0px ${BAND * 100}% 0px` });
  for (const el of root.querySelectorAll<HTMLElement>(`${BLOCKS}, ${TITLES}`)) band.observe(el);

  const options = { signal: lifecycle.signal };
  scroller.addEventListener("scroll", () => {
    const now = performance.now(), by = scroller.scrollTop - was, took = now - then;
    // (One long step is not a flight, nor the first of many.)
    fast = took < 100 && Math.abs(by) > scroller.clientHeight * FLYING * (took / 1000) ? fast + 1 : 0;
    was += by;
    then = now;
    place();
  }, { passive: true, ...options });
  // The text moves without a scroll: fonts, late styles, another height.
  const sizes = new ResizeObserver(() => place());
  sizes.observe(scroller);
  sizes.observe(root);
  const stopJump = onJump(scroller, () => jumpOf(scroller) || place());
  root.addEventListener("focusin", (event) => {
    for (const el of [...away, ...coming]) if (el.contains(event.target as Node)) show(el);
  }, options);

  return () => {
    lifecycle.abort();
    band.disconnect();
    sizes.disconnect();
    stopJump();
    clearTimeout(rest);
    for (const el of [...away, ...coming]) show(el);
    showHeadings();
  };
}
