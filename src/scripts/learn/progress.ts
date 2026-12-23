// The course's pages know what the reader has done (progress-store.ts): the marks beside the lessons (Marks.astro),
// and those on the exercises already answered right. A lesson counts as seen once the end of its text has been
// reached, and as completed once every exercise has been answered right, at the first try or later.
import type { PageFeature } from "../page-features";
import { SOLVED } from "./kit/exercise-event";
import { isCompleted, isSeen, loadProgress, loadSolved, saveSeen, saveSolved, solvedOf } from "./progress-store";

export function mountProgress(root: HTMLElement): PageFeature {
  const progress = loadProgress(), solved = loadSolved(), lifecycle = new AbortController();
  const all = (selector: string) => root.querySelectorAll<HTMLElement>(selector);
  const done = ({ dataset }: HTMLElement, id: string) => solvedOf(solved, id, Number(dataset.version));
  for (const mark of all("[data-seen]")) {
    const id = mark.dataset.seen!, mine = done(mark, id);
    const now = isCompleted(mine) ? "completed" : isSeen(progress, id, Number(mark.dataset.version)) ? "seen" : mine ? "started" : "todo";
    const words = [...mark.querySelectorAll<HTMLElement>("[data-mark]")];
    for (const word of words) word.hidden = word.dataset.mark !== now;
    // (Only the index has a word for a lesson not seen yet.)
    mark.hidden = words.every((word) => word.hidden);
  }
  for (const count of all("[data-solved]")) {
    const mine = done(count, count.dataset.solved!), of = count.dataset.of, always = Number(of) > 0;
    count.hidden = !always && (of !== undefined || !mine || isCompleted(mine));
    count.querySelector("[data-count]")!.textContent = `${mine?.right.length ?? 0}/${mine?.of ?? of ?? 0}`;
  }

  const { lesson } = root.dataset, version = Number(root.dataset.version), end = root.querySelector("[data-lesson-end]");
  if (lesson) {
    const before = done(root, lesson)?.right ?? [], ids = [...new Set([...all("[data-exercise]")].map(({ dataset }) => dataset.exercise!))];
    for (const form of all("[data-exercise]")) if (before.includes(form.dataset.exercise!)) form.querySelector<HTMLElement>("[data-solved-before]")!.hidden = false;
    root.addEventListener(SOLVED, ({ target }) => saveSolved(lesson, version, ids, (target as HTMLElement).dataset.exercise!), { signal: lifecycle.signal });
  }
  // An introduction has been read by whoever goes on from it to a lesson, wherever they are in it.
  if (lesson && root.hasAttribute("data-read-on")) root.addEventListener("click", ({ target }) => {
    if ((target as Element).closest("a[data-goes-on], [data-goes-on] a")) saveSeen(lesson, version);
  }, { signal: lifecycle.signal });
  // On screen, or already above it: a jump, or a quick scroll in a low window, goes past the end between two frames.
  const reached = new IntersectionObserver((entries) => {
    if (!lesson || !entries.some((entry) => entry.isIntersecting)) return;
    saveSeen(lesson, version);
    reached.disconnect();
  }, { root: root.closest("[data-page-scroller]"), rootMargin: "1000000px 0px 0px" });
  if (end) reached.observe(end);
  return {
    root,
    destroy() {
      reached.disconnect();
      lifecycle.abort();
    },
  };
}
