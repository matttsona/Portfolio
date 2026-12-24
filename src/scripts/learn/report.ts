// "Report a mistake" (Report.astro): the section, the kind and the reader's own words join the text on the page, and the
// two links carry that text, in both languages at once. Nothing is sent from here. The link at the end of the contents
// comes with the section the reader was in; whoever scrolls down to the fields finds the whole lesson.
import { contactEmail, repository } from "../../config/contact";
import { scrollerOf } from "../manifest/motion";
import { READ_LINE, currentSection } from "../manifest/toc-tracker";
import type { PageFeature } from "../page-features";
import { issueAddress, mailAddress, reportText, reportTitle, type Address, type ReportWords } from "./report-text";

/** Where the page has stood still for this long (ms), somebody was reading. */
const STAY = 1000;

export function mountReport(root: HTMLElement): PageFeature {
  const lifecycle = new AbortController(), { signal } = lifecycle;
  const lesson = root.closest<HTMLElement>("[data-learn]")!, scroller = scrollerOf(root)!;
  const contents = lesson.querySelector<HTMLElement>("nav.toc")!, way = contents.querySelector<HTMLElement>("[data-report-way]")!;
  const typed = root.querySelector<HTMLTextAreaElement>("[data-report-typed]")!;

  const sides = [...root.querySelectorAll<HTMLElement>("[data-report-words]")].map((side) => {
    const own = `[data-locale="${side.dataset.locale}"]`, one = <T extends HTMLElement>(selector: string) => root.querySelector<T>(`${own} ${selector}`)!;
    const list = one<HTMLSelectElement>("[data-report-where]");
    // The sections as the contents name them. (Mounted again, it does not hold them twice.)
    list.length = 1;
    list.append(...[...contents.querySelectorAll<HTMLAnchorElement>("ol a")].map((link) => new Option(link.querySelector(own)!.textContent!, link.hash.slice(1))));
    return {
      own, list,
      words: JSON.parse(side.dataset.reportWords!) as ReportWords,
      chosen: one("[data-report-chosen]"), text: one("[data-report-text]"),
      mail: one<HTMLAnchorElement>("[data-report-mail]"), issue: one<HTMLAnchorElement>("[data-report-issue]"),
    };
  });

  const carry = (link: HTMLAnchorElement, { href, whole }: Address) => {
    link.href = href;
    link.parentElement!.querySelector<HTMLElement>("[data-report-cut]")!.hidden = whole;
  };
  const write = () => {
    const kind = root.querySelector("input:checked")!.closest("label")!;
    for (const { own, list, words: { course, names, facts }, chosen, text, mail, issue } of sides) {
      const where = list.selectedOptions[0].text, page = `${location.origin}${root.dataset.report}${list.value && `#${list.value}`}`;
      const now = { ...facts, where, page, kind: kind.querySelector(own)!.textContent! };
      const title = reportTitle(course, now), whole = reportText(names, now, typed.value);
      chosen.textContent = where;
      text.textContent = whole;
      carry(mail, mailAddress(contactEmail, title, whole));
      carry(issue, issueAddress(repository, title, whole));
    }
  };
  const choose = (section: string) => {
    for (const { list } of sides) list.value = section;
    write();
  };
  root.addEventListener("input", ({ target }) => {
    if (target instanceof HTMLSelectElement) choose(target.value);
    else write();
  }, { signal });
  // (The browser may have kept what was typed, across a reload.)
  write();

  const sections = [...lesson.querySelectorAll<HTMLElement>("section[data-chapter-n]")];
  /** The section being read ("": none yet), unless the text is over or, on a small screen, the contents are above it and in view. */
  const reading = (): string | undefined => {
    const { top, height } = scroller.getBoundingClientRect(), below = (el: Element) => el.getBoundingClientRect().top - top;
    if (below(lesson.querySelector("[data-lesson-end]")!) <= height * READ_LINE) return;
    if (getComputedStyle(contents).position !== "sticky" && way.getBoundingClientRect().bottom > top) return;
    return sections[currentSection(sections.map(below), height)]?.id ?? "";
  };
  // Whoever has come up to the contents, or down to the end, was in the last section they stopped at.
  let last = "", timer = 0;
  scroller.addEventListener("scroll", () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => (last = reading() ?? last), STAY);
  }, { passive: true, signal });
  // (Before the page moves: navigation-anchors.ts.)
  way.addEventListener("click", () => choose(reading() ?? last), { signal });

  return {
    root,
    destroy() {
      clearTimeout(timer);
      lifecycle.abort();
    },
  };
}
