// Reading page: the TOC item of the chapter being read gets aria-current="true". "Current" is the
// last chapter whose top has crossed the scroller's top plus a quarter of its height; before the
// first chapter nothing is current. During a jump it is the chapter it goes to, at once. The TOC column scrolls to keep that item in view, on its own:
// the page scroller is never touched.
import type { PageFeature } from "../page-features";
import { jumpOf, onJump } from "./jump";
import { onLanguageChange, scrollerOf } from "./motion";

/** Share of the scroller's height below its top where a chapter becomes the current one. */
export const READ_LINE = 0.25;

/**
 * The current one of `tops` (section tops relative to the scroller's top, in page order): the last
 * that has crossed READ_LINE, or -1 before the first. Shared with the rail's readout (rail-marks.ts),
 * so the TOC and the readout never disagree.
 */
export function currentSection(tops: readonly number[], viewHeight: number): number {
  const line = viewHeight * READ_LINE;
  let current = -1;
  while (current + 1 < tops.length && tops[current + 1] <= line) current++;
  return current;
}

export function mountTocTracker(root: HTMLElement): PageFeature {
  const scroller = scrollerOf(root);
  const toc = root.querySelector<HTMLElement>("nav.toc");
  const chapters = Array.from(root.querySelectorAll<HTMLElement>("section[data-chapter-n]"));
  if (!scroller || !toc || !chapters.length) return { root, destroy() {} };

  // What scrolls: the whole column, or only its list, when something after it stays in sight (learn/LessonLayout.astro).
  const column = toc.querySelector<HTMLElement>("[data-toc-list]") ?? toc;
  const links = new Map<string, HTMLAnchorElement>();
  for (const link of toc.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) links.set(link.hash.slice(1), link);

  let frame = 0;
  let current: HTMLAnchorElement | undefined;

  const keepInView = (link: HTMLElement) => {
    // Only a TOC that scrolls itself (sticky column): inline, the page scroller is its container.
    if (column.scrollHeight <= column.clientHeight + 1 || getComputedStyle(column).overflowY === "visible") return;
    const box = column.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    const margin = Math.min(48, box.height / 4);
    if (item.top < box.top + margin) column.scrollTop += item.top - box.top - margin;
    else if (item.bottom > box.bottom - margin) column.scrollTop += item.bottom - box.bottom + margin;
  };

  const update = () => {
    frame = 0;
    const view = scroller.getBoundingClientRect();
    const jump = jumpOf(scroller), ahead = jump ? jump.to - scroller.scrollTop : 0;
    const index = currentSection(chapters.map((chapter) => chapter.getBoundingClientRect().top - view.top - ahead), view.height);
    let next: HTMLAnchorElement | undefined;
    // A chapter "in preparation" has no link: the previous written one stays marked.
    for (let i = index; i >= 0 && !next; i--) next = links.get(chapters[i].id);
    if (next === current) return;
    current?.removeAttribute("aria-current");
    next?.setAttribute("aria-current", "true");
    current = next;
    if (next) keepInView(next);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  // Crossings of the band between the scroller's top and the read line decide when to measure again.
  const band = new IntersectionObserver(schedule, {
    root: scroller,
    rootMargin: `0px 0px -${(1 - READ_LINE) * 100}% 0px`,
  });
  chapters.forEach((chapter) => band.observe(chapter));
  const stopLanguage = onLanguageChange(schedule);
  // (A jump calls back on every step; only its start and its end say something new.)
  let to: number | undefined;
  const stopJumps = onJump(scroller, () => {
    if (to !== (to = jumpOf(scroller)?.to)) schedule();
  });
  schedule();

  return {
    root,
    destroy() {
      if (frame) cancelAnimationFrame(frame);
      band.disconnect();
      stopLanguage();
      stopJumps();
      current?.removeAttribute("aria-current");
    },
  };
}
