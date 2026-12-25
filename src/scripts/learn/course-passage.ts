// The ways to a page of the course (spec 2026-12-23), under the paper of manifest/passage-paper.ts:
//
// - Index to lesson, and back: the title goes from its row to the head of the lesson, or from there to its row
//   (title-flight.ts). Where it cannot, because it is not on screen here or will not be there, the page only dithers
//   out and the new one in; back in the index, the row of the lesson that was left is marked for a moment.
// - Lesson to lesson: the front goes from the bottom up towards the next one, from the top down towards the one before.
// - Between the index, the glossary and the formula sheet: what is under the ways to see the course changes, from the
//   top down; the ways stay where they are, and the ink goes to the new one (CourseViews.astro).
// - From anywhere else: the same, as the reader goes forward or back.
import type { TransitionBeforePreparationEvent, TransitionBeforeSwapEvent } from "astro:transitions/client";
import { COURSE, COURSE_PAGES, isCoursePath } from "../../config/routes";
import { underPaper } from "../manifest/passage-paper";
import { scrollerNow, type Passage } from "../manifest/passage-stage";
import { keepScroll, keptTop } from "../scroll-memory";
import { isInView, TitleFlight, titleOfLesson } from "./title-flight";
import { askForView } from "./visit";

/** Seconds: the page going, and the next one coming. */
const GO = 0.2, COME = 0.22;
/** The same with the title on its way: to a lesson; and back to the index, by who is in more of a hurry. (The paper opens after it, never before.) */
const THERE = { covers: 0.2, opens: 0.36 }, HOMEWARDS = { covers: 0.16, opens: 0.24 };
/** How quick the title is, there and back (title-flight.ts). */
const FLIES = 17, RETURNS = 21;

const path = (url: string) => url.replace(/\/+$/, "");
const lessonNow = () => document.querySelector<HTMLElement>("[data-lesson]")?.dataset.lesson;

export function toCourse(event: TransitionBeforePreparationEvent, to: string): Passage | null {
  if (!isCoursePath(to)) return null;
  const passage = wayTo(event, to);
  // The card a link was pressed in lies over everything, the layer too. (Closed only now: the passage has seen where the link is.)
  document.querySelector<HTMLElement>("[data-concept-card]:popover-open")?.hidePopover();
  return passage;
}

function wayTo(event: TransitionBeforePreparationEvent, to: string): Passage {
  const id = lessonNow(), back = event.direction === "back", ways = waysThatStay(event, to);
  if (ways) {
    mark(ways, wayPressed(event));
    return underPaper(event, { covers: GO, opens: COME, way: -1, from: Math.ceil(ways.getBoundingClientRect().bottom) });
  }
  const traveller = id === undefined ? fromIndex(event, to) : to === COURSE ? fromLesson(id) : null;
  if (traveller) {
    const passage = underPaper(event, id !== undefined ? { ...HOMEWARDS, way: -1, traveller } : { ...THERE, way: -1, traveller, over: unfold });
    return {
      ...passage,
      beforeSwap(swap) {
        if (id === undefined) fold(swap.newDocument);
        traveller.awaitIn(swap.newDocument);
        passage.beforeSwap(swap);
      },
    };
  }
  const beside = [...document.querySelectorAll<HTMLAnchorElement>("[data-way] a")].find((link) => path(link.pathname) === to)?.closest<HTMLElement>("[data-way]");
  const down = to === COURSE || (beside ? beside.dataset.way !== "next" : back);
  const passage = underPaper(event, { covers: GO, opens: COME, way: down ? -1 : 1 });
  return id === undefined || to !== COURSE ? passage : {
    ...passage,
    afterSwap() {
      passage.afterSwap();
      titleOfLesson(id)?.closest("[data-pressed-whole]")?.setAttribute("data-left", "");
    },
  };
}

/** The title that leads there: that of a row of the list, or beside the map the one over the link. */
function fromIndex(event: TransitionBeforePreparationEvent, to: string): TitleFlight | null {
  const link = [...document.querySelectorAll<HTMLAnchorElement>("a:is([data-lesson-title], [data-goes-to])")].find((one) => path(one.pathname) === to && one.getClientRects().length);
  const title = link && titleOfLesson(link.dataset.lessonTitle ?? link.dataset.goesTo!);
  // (Forward, to the middle of a lesson: its title is not to be seen there.)
  if (!title || !isInView(title) || (event.navigationType === "traverse" && keptTop() > 0)) return null;
  // The head of a page of the course is in the same place on all of them, more or less: that of this one.
  const scroller = scrollerNow()!, head = scroller.querySelector("h1")!, box = head.getBoundingClientRect();
  return TitleFlight.of(title, title.dataset.lessonTitle!, FLIES, () => ({ x: box.left, y: box.top + scroller.scrollTop, size: parseFloat(getComputedStyle(head).fontSize) }));
}

/** The title at the head of the lesson. Its row may be anywhere: it only begins to draw in. */
function fromLesson(id: string): TitleFlight | null {
  const title = titleOfLesson(id);
  return isInView(title) ? TitleFlight.of(title, id, RETURNS, ({ x, y, size }) => ({ x, y, size: size / 2 })) : null;
}

// ---- A lesson opened at its head ----

/** Its chapters out of sight are not laid out while the title flies: a whole lesson in one frame would hold it still. */
const FOLDED = "data-folded";
function fold(next: Document): void {
  for (const chapter of next.querySelectorAll("[data-lesson] .chapter")) chapter.setAttribute(FOLDED, "");
}
/** Once nothing moves any more, one for each frame; all at once for a reader who is already on the way down. */
function unfold(): void {
  const [chapter, more] = document.querySelectorAll(`[${FOLDED}]`), scroller = scrollerNow();
  if (!chapter) return;
  if (scroller?.scrollTop) return document.querySelectorAll(`[${FOLDED}]`).forEach((all) => all.removeAttribute(FOLDED));
  chapter.removeAttribute(FOLDED);
  if (more) requestAnimationFrame(unfold);
}

// ---- The ways to see the course ----

const wayPressed = (event: { sourceElement?: Element }) => event.sourceElement?.closest<HTMLAnchorElement>("[data-views] a") ?? null;

/** Those on screen, when the page to come has them in the same place. (The map does not: it comes whole on screen.) */
function waysThatStay(event: TransitionBeforePreparationEvent | TransitionBeforeSwapEvent, to: string): HTMLElement | null {
  const ways = document.querySelector<HTMLElement>("[data-views]"), scroller = scrollerNow();
  if (!ways || !scroller || !(to === COURSE || Object.values<string>(COURSE_PAGES).includes(to))) return null;
  const box = ways.getBoundingClientRect(), view = scroller.getBoundingClientRect();
  if (box.top < view.top || box.bottom > view.bottom) return null;
  const pressed = wayPressed(event);
  const same = event.navigationType === "traverse" ? keptTop() === Math.round(scroller.scrollTop) : pressed && pressed.dataset.opens !== "map";
  return same ? ways : null;
}

function mark(ways: HTMLElement, pressed: HTMLElement | null): void {
  if (!pressed) return;
  for (const way of ways.querySelectorAll("[aria-pressed]")) way.setAttribute("aria-pressed", "false");
  for (const way of ways.querySelectorAll("[aria-current]")) way.removeAttribute("aria-current");
  pressed.setAttribute("aria-current", "page");
}

// ---- Where the next page opens ----

/** On the scroller of the page to come (px): where it opens, for the ways to stay where they are. */
const STAYS = "data-stays";

/** astro:before-swap: the page to come knows which lesson, or which way to see the course, it is reached from. */
export function markPlace(event: TransitionBeforeSwapEvent): void {
  const next = event.newDocument, id = lessonNow(), view = wayPressed(event)?.dataset.opens;
  if (id !== undefined) next.querySelector(`a[data-lesson-title="${CSS.escape(id)}"]`)?.closest("[data-pressed-whole]")?.setAttribute("data-from", "");
  if (view === "list" || view === "path" || view === "map") askForView(view);
  if (waysThatStay(event, path(event.to.pathname))) next.querySelector("[data-page-scroller]")?.setAttribute(STAYS, String(scrollerNow()!.scrollTop));
}

/** Reached by a link, the page opens there. (By back and forward, where it was left: scroll-memory.ts.) */
export function showPlace(): void {
  const scroller = scrollerNow(), top = Number(scroller?.getAttribute(STAYS));
  if (scroller && top) keepScroll(scroller, () => (scroller.scrollTop = top));
  else showLessonLeft();
}

/** The index opens where the row of the lesson that was left can be seen. */
export function showLessonLeft(): void {
  const scroller = scrollerNow(), row = scroller?.querySelector("[data-from]");
  if (!scroller || !row) return;
  keepScroll(scroller, () => {
    const view = scroller.getBoundingClientRect(), box = row.getBoundingClientRect(), top = box.top - view.top + scroller.scrollTop;
    scroller.scrollTop = top + box.height <= view.height ? 0 : top - (view.height - box.height) / 2;
  });
}
