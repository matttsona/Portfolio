// From the sphere of a lesson's words to the point that explains one, and back. A word the reader has come to has a link
// beside it, to the definitions at the end of the lesson (BackToRecap.astro): for whoever comes from the sphere it leads
// to the sphere, which opens on that word (course-map.ts). It is the other again as soon as the definitions are used.
import { COURSE } from "../../../config/routes";
import type { PageFeature } from "../../page-features";
import { VISIT } from "../visit";

const KEY = VISIT.point;

/** `point`: "<lesson>/<word>". */
export function leaveForPoint(point: string): void {
  try {
    sessionStorage.setItem(KEY, point);
  } catch {
    // The link will be the usual one.
  }
}
export function forgetPoint(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept either.
  }
}
function readPoint(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** `template`: the words of the link, in both languages (LessonLayout.astro). */
export function mountMapReturn(template: HTMLElement): PageFeature {
  const lifecycle = new AbortController(), lesson = template.closest<HTMLElement>("[data-lesson]")!, point = readPoint();
  const word = point?.startsWith(`${lesson.dataset.lesson}/`) ? point.slice(lesson.dataset.lesson!.length + 1) : null;
  // (Another lesson: that way back is over.)
  if (!word) forgetPoint();
  else {
    const links = [...lesson.querySelectorAll<HTMLAnchorElement>(`a[data-term-back="${CSS.escape(word)}"]`)].map((link) => ({ link, href: link.getAttribute("href")!, words: [...link.childNodes] }));
    for (const { link } of links) {
      link.href = COURSE;
      link.replaceChildren((template as HTMLTemplateElement).content.cloneNode(true));
    }
    lesson.addEventListener("click", ({ target }) => {
      const to = (target as Element).closest<HTMLAnchorElement>("a[href^='#']")?.hash.slice(1);
      if (!to || !links.some(({ link }) => link.previousElementSibling?.id === to)) return;
      for (const { link, href, words } of links) {
        link.setAttribute("href", href);
        link.replaceChildren(...words);
      }
      forgetPoint();
      lifecycle.abort();
    }, { signal: lifecycle.signal, capture: true });
  }
  return { root: template, destroy: () => lifecycle.abort() };
}
