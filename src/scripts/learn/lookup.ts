// The glossary and the formula sheet (Glossary.astro, FormulaSheet.astro; how they are laid out: Lookup.astro). The
// search and the filter by course follow the rules of the index (filter.ts): names first, and what is said of them only
// when no name matches. On a phone an entry opens under its name, by itself when the search leaves few. What was
// searched and opened stays in the history entry: whoever comes back from a lesson finds the page as it was.
import type { PageFeature } from "../page-features";
import { fragmentTarget, offsetOf } from "../manifest/jump";
import { gsap } from "../manifest/motion";
import { keepScroll } from "../scroll-memory";
import { glideTo } from "../smooth-scroll";
import { matches } from "./filter";
import { createFilterBar, readWanted } from "./filter-bar";
import { createSymbols } from "./kit/symbols";
import { moveRows } from "./list-motion";
import { ROOMY } from "./place";

const KEY = "learnLookup";
/** So many left by a search open by themselves. */
const FEW = 3;
/** From this width up the tools are beside the list (Lookup.astro). */
const BESIDE = "(min-width: 1100px)";
/** px between the search and the top of the screen, once it is brought there. */
const ABOVE = 8;

interface Entry {
  id: string;
  /** One, with both languages in it, or one for each language (the words, which each language puts in its own order). */
  elements: HTMLElement[];
  course: string;
  name: string;
  /** All that is said of it. */
  more: string;
}

/** The words in them, with a space between two elements side by side. */
const wordsIn = (elements: Iterable<Element>) => [...elements].flatMap((element) => (element.children.length ? [...element.children] : [element])).map(({ textContent }) => textContent).join(" ");

function entriesIn(root: HTMLElement): Entry[] {
  const found = new Map<string, HTMLElement[]>();
  for (const element of root.querySelectorAll<HTMLElement>("[data-entry]")) found.set(element.dataset.entry!, [...(found.get(element.dataset.entry!) ?? []), element]);
  return [...found].map(([id, elements]) => {
    const all = (selector: string) => elements.flatMap((element) => [...element.querySelectorAll(selector)]);
    // (A formula is found by its lesson too, as a lesson of the index by the part it is in.)
    const under = elements[0].closest("[data-group]")?.querySelectorAll("[data-part]") ?? [];
    return { id, elements, course: elements[0].dataset.course!, name: wordsIn([...all("[data-says]"), ...under]), more: wordsIn(all("[data-tells]")) };
  });
}

export function mountLookup(root: HTMLElement): PageFeature {
  const lifecycle = new AbortController(), { signal } = lifecycle;
  const one = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const entries = entriesIn(root), groups = [...root.querySelectorAll<HTMLElement>("[data-group]")];
  /** To a letter, or to a lesson. */
  const jumps = [...root.querySelectorAll<HTMLAnchorElement>("[data-jumps] a")].map((link) => ({ link, href: link.getAttribute("href")!, group: document.getElementById(link.hash.slice(1))!.closest<HTMLElement>("[data-group]")! }));
  const blocks = [...groups, ...entries.flatMap(({ elements }) => elements)], scroller = root.closest<HTMLElement>("[data-page-scroller]")!;
  const roomy = matchMedia(ROOMY), calm = matchMedia("(prefers-reduced-motion: reduce)");

  const kept = Object((history.state as Record<string, unknown> | null)?.[KEY]) as Record<string, unknown>;
  /** What the reader has opened, or was led to. */
  const opened = new Set(Array.isArray(kept.opened) ? kept.opened : []);
  const bar = createFilterBar(one("[data-filters]"), readWanted(kept), (what) => {
    let glide = NaN;
    moveRows(blocks, () => {
      apply();
      glide = settle(what);
    });
    if (!Number.isNaN(glide)) glideTo(scroller, glide, 0.4, gsap.parseEase("power2.out"), () => {}, () => {});
  }, signal);

  function remember(): void {
    if (history.state === null) return;
    const { text, courses } = bar.wanted;
    try {
      history.replaceState({ ...history.state, [KEY]: { text, courses, opened: [...opened] } }, "", undefined);
    } catch {
      // (Safari allows so many in so long.) The next one says it all.
    }
  }

  const fold = (element: HTMLElement) => element.querySelector<HTMLDetailsElement>(":scope > details") ?? (element as HTMLDetailsElement);
  /** With room for it an entry is whole, and its name is no button. */
  function lay(entry: Entry, open: boolean): void {
    for (const details of entry.elements.map(fold)) {
      details.open = open || roomy.matches;
      details.querySelector("summary")!.tabIndex = roomy.matches ? -1 : 0;
    }
  }

  /** The lessons of the formula sheet: beside the list they are in sight; over it they close behind who chooses one. */
  const contents = root.querySelector<HTMLDetailsElement>("[data-contents]"), beside = matchMedia(BESIDE);
  function layContents(): void {
    if (!contents) return;
    contents.open = beside.matches;
    contents.querySelector("summary")!.tabIndex = beside.matches ? -1 : 0;
  }

  function apply(): void {
    const { wanted } = bar, by = (text: (entry: Entry) => string) => new Set(entries.filter((entry) => matches(wanted, { course: entry.course, state: null, text: text(entry), words: [] })));
    const searched = wanted.text.trim() !== "", named = by(({ name }) => name), left = named.size ? named : by(({ name, more }) => `${name} ${more}`);
    for (const entry of entries) {
      const out = !left.has(entry);
      for (const element of entry.elements) element.hidden = out;
      lay(entry, opened.has(entry.id) || (searched && !out && left.size <= FEW));
    }
    for (const group of groups) group.hidden = !group.querySelector("[data-entry]:not([hidden])");
    // With nothing left there it leads nowhere.
    for (const { link, href, group } of jumps) {
      if (group.hidden) link.removeAttribute("href");
      else link.setAttribute("href", href);
    }
    one("[data-inside]").hidden = !!named.size || !left.size;
    root.toggleAttribute("data-searching", searched);
    bar.show(left.size);
    remember();
  }

  /**
   * What is left is seen from its beginning. Beside the search, the list goes back up at once. Under it, the search goes
   * to the top of the screen while one writes (a phone's keyboard takes the lower half): where to, if it is not there.
   */
  function settle(what: "text" | "filter"): number {
    const top = one(beside.matches ? ".lookup > .found" : "[data-filters]").getBoundingClientRect().top - scroller.getBoundingClientRect().top - ABOVE;
    if (beside.matches && top < 0) scroller.scrollTop += top;
    if (beside.matches || what === "filter" || !bar.wanted.text || Math.abs(top) < 1) return NaN;
    if (!calm.matches) return scroller.scrollTop + top;
    scroller.scrollTop += top;
    return NaN;
  }

  /** The word an address names, in the language on screen: "#word-entropy" opens "#parola-entropia" on the Italian page. */
  function lead(arriving: boolean): void {
    for (const element of root.querySelectorAll("[data-target]")) element.removeAttribute("data-target");
    const named = fragmentTarget(location.hash), entry = named && entries.find(({ elements }) => elements.includes(named));
    if (!entry) return;
    const locale = document.documentElement.lang, shown = entry.elements.find((element) => (element.closest<HTMLElement>("[data-locale]")?.dataset.locale ?? locale) === locale)!;
    if (arriving && !opened.has(entry.id)) {
      opened.add(entry.id);
      if (named.hidden) bar.empty();
      apply();
    }
    if (shown === named) return;
    // (Without the router: it is the same place, under its other name.)
    history.replaceState(history.state, "", `#${shown.id}`);
    shown.setAttribute("data-target", "");
    if (arriving) keepScroll(scroller, () => (scroller.scrollTop = offsetOf(scroller, shown)));
  }

  root.addEventListener("click", (event) => {
    const target = event.target as Element, summary = target.closest("summary");
    if (contents?.contains(target)) {
      if (beside.matches && summary) event.preventDefault();
      else if (!beside.matches && target.closest("a[href]")) contents.open = false;
      return;
    }
    const entry = summary && entries.find(({ elements }) => elements.some((element) => element.contains(summary)));
    if (!entry) return;
    event.preventDefault();
    if (roomy.matches) return;
    const open = !(summary.parentElement as HTMLDetailsElement).open;
    if (open) opened.add(entry.id);
    else opened.delete(entry.id);
    lay(entry, open);
    remember();
  }, { signal });
  roomy.addEventListener("change", apply, { signal });
  beside.addEventListener("change", layContents, { signal });
  for (const formula of root.querySelectorAll<HTMLElement>("[data-symbols]")) createSymbols(formula, signal);
  window.addEventListener("hashchange", () => lead(true), { signal });
  const language = new MutationObserver(() => lead(false));
  language.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  layContents();
  apply();
  lead(true);

  return {
    root,
    destroy() {
      language.disconnect();
      lifecycle.abort();
    },
  };
}
