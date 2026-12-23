// The course's pages know what the reader has done (progress-store.ts): the marks beside the lessons (Marks.astro),
// and those on the exercises already answered right. A lesson counts as seen once the end of its text has been on
// screen, and as completed once every exercise has been answered right, at the first try or later.
import type { PageFeature } from "../page-features";
import { SOLVED } from "./kit/exercise-event";
import { isCompleted, isSeen, loadProgress, loadSolved, saveSeen, saveSolved, solvedOf } from "./progress-store";

export function mountProgress(root: HTMLElement): PageFeature {
  const progress = loadProgress(), solved = loadSolved(), lifecycle = new AbortController();
  const all = (selector: string) => root.querySelectorAll<HTMLElement>(selector);
  const done = ({ dataset }: HTMLElement, id: string) => solvedOf(solved, id, Number(dataset.version));
  for (const mark of all("[data-seen]")) {
    const id = mark.dataset.seen!, completed = isCompleted(done(mark, id));
    mark.hidden = !completed && !isSeen(progress, id, Number(mark.dataset.version));
    for (const word of mark.querySelectorAll<HTMLElement>("[data-mark]")) word.hidden = (word.dataset.mark === "completed") !== completed;
  }
  for (const count of all("[data-solved]")) {
    const mine = done(count, count.dataset.solved!);
    count.hidden = !mine || isCompleted(mine);
    if (mine) count.querySelector("[data-count]")!.textContent = `${mine.right.length}/${mine.of}`;
  }

  const { lesson } = root.dataset, version = Number(root.dataset.version), end = root.querySelector("[data-lesson-end]");
  if (lesson) {
    const before = done(root, lesson)?.right ?? [], ids = [...new Set([...all("[data-exercise]")].map(({ dataset }) => dataset.exercise!))];
    for (const form of all("[data-exercise]")) if (before.includes(form.dataset.exercise!)) form.querySelector<HTMLElement>("[data-solved-before]")!.hidden = false;
    root.addEventListener(SOLVED, ({ target }) => saveSolved(lesson, version, ids, (target as HTMLElement).dataset.exercise!), { signal: lifecycle.signal });
  }
  const reached = new IntersectionObserver((entries) => {
    if (!lesson || !entries.some((entry) => entry.isIntersecting)) return;
    saveSeen(lesson, version);
    reached.disconnect();
  });
  if (end) reached.observe(end);
  return {
    root,
    destroy() {
      reached.disconnect();
      lifecycle.abort();
    },
  };
}
