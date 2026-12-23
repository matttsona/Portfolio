// The course's pages know what the reader has seen (progress-store.ts): the marks beside the lessons ([data-seen]),
// and on a lesson, which counts as seen once the end of its text has been on screen.
import type { PageFeature } from "../page-features";
import { isSeen, loadProgress, saveSeen } from "./progress-store";

export function mountProgress(root: HTMLElement): PageFeature {
  const progress = loadProgress();
  for (const mark of root.querySelectorAll<HTMLElement>("[data-seen]")) {
    mark.hidden = !isSeen(progress, mark.dataset.seen!, Number(mark.dataset.version));
  }
  const { lesson, version } = root.dataset, end = root.querySelector("[data-lesson-end]");
  const reached = new IntersectionObserver((entries) => {
    if (!lesson || !entries.some((entry) => entry.isIntersecting)) return;
    saveSeen(lesson, Number(version));
    reached.disconnect();
  });
  if (end) reached.observe(end);
  return { root, destroy: () => reached.disconnect() };
}
