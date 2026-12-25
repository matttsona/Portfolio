// The search and the filters of the index (LessonFilters.astro), for the list, the path and the map alike: what is left
// out is hidden from the first and steps back in the others. They stay for the visit, like the view (map/course-map.ts).
import { COURSE_PAGES } from "../../config/routes";
import { ANCHORS } from "../../contents/learn/sections";
import type { PageFeature } from "../page-features";
import { showLessonLeft } from "./course-passage";
import { isIdle, matches, type Entry, type Wanted } from "./filter";
import { createFilterBar, readWanted } from "./filter-bar";
import { FILTERED } from "./map/course-map";
import { moveRows } from "./list-motion";
import { loadProgress, loadSolved, stateOf } from "./progress-store";
import { VISIT } from "./visit";

const KEY = VISIT.filters;

function readKept(): Wanted {
  try {
    return readWanted(JSON.parse(sessionStorage.getItem(KEY) ?? "{}"));
  } catch {
    return readWanted(null);
  }
}

/** The name of a word of the map, in both languages: a link to its place in the glossary, if it is there already. */
function wordLinks(word: HTMLElement): Node[] {
  return [...word.querySelectorAll<HTMLElement>("[data-locale]")].map((name) => {
    if (!word.dataset.glossary) return name.cloneNode(true);
    const link = document.createElement("a"), locale = name.dataset.locale as keyof typeof ANCHORS;
    link.href = `${COURSE_PAGES.glossary}#${ANCHORS[locale].term}-${word.dataset.glossary}`;
    link.dataset.locale = locale;
    link.append(name.cloneNode(true));
    return link;
  });
}

export function mountIndexFilters(root: HTMLElement): PageFeature {
  const lifecycle = new AbortController(), { signal } = lifecycle;
  const every = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
  const sections = every("[data-course]"), topics = every("[data-topic]"), progress = loadProgress(), solved = loadSolved();

  const rows = every("[data-row]").map((row) => {
    const id = row.dataset.row!, node = root.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`), stop = root.querySelector<HTMLElement>(`[data-spot="${CSS.escape(id)}"]`), words = every(`[data-words="${CSS.escape(id)}"] [data-word-of]`);
    const entry: Entry = {
      course: row.closest<HTMLElement>("[data-course]")!.dataset.course!,
      // (A lesson still to come is, for its reader, one to see.)
      state: node ? stateOf(progress, solved, id, Number(node.dataset.version)) : null,
      // (The two languages stand side by side in the page: a space between them.)
      // The part of the course it is in counts too.
      text: [...row.querySelectorAll("[data-says] [data-locale]"), ...(row.closest("[data-topic]")?.querySelectorAll("[data-part] [data-locale]") ?? [])].map(({ textContent }) => textContent).join(" "),
      words: words.map((word) => [...word.children].map(({ textContent }) => textContent).join(" ")),
    };
    return { row, node, stop, entry, words, found: row.querySelector<HTMLElement>("[data-found]") };
  });
  const lessons = rows.filter(({ node }) => node), blocks = [...sections, ...topics, ...rows.map(({ row }) => row)];

  // How many lessons each filter has.
  for (const chip of every("[data-filter]")) {
    const { filter, value } = chip.dataset, count = lessons.filter(({ entry }) => (filter === "course" ? entry.course : entry.state) === value).length;
    chip.querySelector("[data-count-of]")!.textContent = String(count);
  }

  const bar = createFilterBar(root.querySelector<HTMLElement>("[data-filters]")!, readKept(), () => moveRows(blocks, apply), signal);

  function apply(): void {
    const { wanted } = bar, idle = isIdle(wanted);
    let left = 0;
    for (const { row, node, stop, entry, words, found } of rows) {
      const by = matches(wanted, entry), out = by === null;
      row.hidden = out;
      node?.toggleAttribute("data-out", out);
      stop?.toggleAttribute("data-out", out);
      if (node && !out) left++;
      words.forEach((word, i) => word.toggleAttribute("data-named", !!by?.includes(i)));
      if (!found) continue;
      found.hidden = !by?.length;
      found.querySelector("[data-found-words]")!.replaceChildren(...(by ?? []).flatMap((i, at) => [...(at ? [", "] : []), ...wordLinks(words[i])]));
    }
    // (A part still to come has nothing to find.)
    for (const topic of topics) topic.hidden = topic.querySelector("[data-row]") ? !topic.querySelector("[data-row]:not([hidden])") : !idle;
    for (const section of sections) section.hidden = !section.querySelector("[data-row]:not([hidden])");
    bar.show(left);
    try {
      sessionStorage.setItem(KEY, JSON.stringify(wanted));
    } catch {
      // Not remembered: the index opens with all its lessons.
    }
    root.dispatchEvent(new CustomEvent(FILTERED));
  }

  apply();
  // The row of the lesson that was left is higher up now that others are out.
  if (!isIdle(bar.wanted) && root.querySelector("[data-from]")?.getClientRects().length) showLessonLeft();

  return { root, destroy: () => lifecycle.abort() };
}
