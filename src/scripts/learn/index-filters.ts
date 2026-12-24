// The search and the filters of the index (LessonFilters.astro), for the list and for the map alike: what is left out is
// hidden from the one and steps back in the other. They stay for the visit, like the view (map/course-map.ts).
import type { PageFeature } from "../page-features";
import { showLessonLeft } from "./course-passage";
import { isIdle, matches, type Entry, type Wanted } from "./filter";
import { FILTERED } from "./map/course-map";
import { moveRows } from "./list-motion";
import { loadProgress, loadSolved, stateOf } from "./progress-store";
import { VISIT } from "./visit";

const KEY = VISIT.filters;
const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter((one) => typeof one === "string") : []);

function readKept(): Wanted {
  try {
    const { text, courses, states } = JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
    return { text: typeof text === "string" ? text : "", courses: texts(courses), states: texts(states) };
  } catch {
    return { text: "", courses: [], states: [] };
  }
}

export function mountIndexFilters(root: HTMLElement): PageFeature {
  const lifecycle = new AbortController(), { signal } = lifecycle;
  const one = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const every = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
  const bar = one("[data-filters]"), search = one<HTMLInputElement>("[data-search]"), clear = one("[data-clear]"), reset = one("[data-reset]");
  const chips = every("[data-filter]"), sections = every("[data-course]"), topics = every("[data-topic]"), progress = loadProgress(), solved = loadSolved();

  const rows = every("[data-row]").map((row) => {
    const id = row.dataset.row!, node = root.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`), words = every(`[data-words="${CSS.escape(id)}"] [data-word-of]`);
    const entry: Entry = {
      course: row.closest<HTMLElement>("[data-course]")!.dataset.course!,
      // (A lesson still to come is, for its reader, one to see.)
      state: node ? stateOf(progress, solved, id, Number(node.dataset.version)) : null,
      // (The two languages stand side by side in the page: a space between them.)
      // The part of the course it is in counts too.
      text: [...row.querySelectorAll("[data-says] [data-locale]"), ...(row.closest("[data-topic]")?.querySelectorAll("[data-part] [data-locale]") ?? [])].map(({ textContent }) => textContent).join(" "),
      words: words.map((word) => [...word.children].map(({ textContent }) => textContent).join(" ")),
    };
    return { row, node, entry, words, found: row.querySelector<HTMLElement>("[data-found]") };
  });
  const lessons = rows.filter(({ node }) => node), blocks = [...sections, ...topics, ...rows.map(({ row }) => row)];

  // How many lessons each filter has.
  for (const chip of chips) {
    const { filter, value } = chip.dataset, count = lessons.filter(({ entry }) => (filter === "course" ? entry.course : entry.state) === value).length;
    chip.querySelector("[data-count-of]")!.textContent = String(count);
  }

  const known = (kind: string) => chips.filter(({ dataset }) => dataset.filter === kind).map(({ dataset }) => dataset.value!), kept = readKept();
  let wanted: Wanted = { text: kept.text, courses: kept.courses.filter((id) => known("course").includes(id)), states: kept.states.filter((id) => known("state").includes(id)) };

  function apply(): void {
    const idle = isIdle(wanted);
    let left = 0;
    for (const { row, node, entry, words, found } of rows) {
      const by = matches(wanted, entry), out = by === null;
      row.hidden = out;
      node?.toggleAttribute("data-out", out);
      if (node && !out) left++;
      words.forEach((word, i) => word.toggleAttribute("data-named", !!by?.includes(i)));
      if (!found) continue;
      found.hidden = !by?.length;
      found.querySelector("[data-found-words]")!.replaceChildren(...(by ?? []).flatMap((i, at) => [...(at ? [", "] : []), ...[...words[i].childNodes].map((child) => child.cloneNode(true))]));
    }
    // (A part still to come has nothing to find.)
    for (const topic of topics) topic.hidden = topic.querySelector("[data-row]") ? !topic.querySelector("[data-row]:not([hidden])") : !idle;
    for (const section of sections) section.hidden = !section.querySelector("[data-row]:not([hidden])");
    for (const chip of chips) chip.setAttribute("aria-pressed", String((chip.dataset.filter === "course" ? wanted.courses : wanted.states).includes(chip.dataset.value!)));
    clear.hidden = !search.value;
    reset.hidden = idle;
    one("[data-remaining]").hidden = idle || !left;
    one("[data-remaining-count]").textContent = String(left);
    one("[data-remaining-one]").hidden = left !== 1;
    one("[data-remaining-many]").hidden = left === 1;
    one("[data-none]").hidden = left > 0;
    try {
      sessionStorage.setItem(KEY, JSON.stringify(wanted));
    } catch {
      // Not remembered: the index opens with all its lessons.
    }
    root.dispatchEvent(new CustomEvent(FILTERED));
  }

  search.addEventListener("input", () => {
    wanted = { ...wanted, text: search.value };
    moveRows(blocks, apply);
  }, { signal });
  bar.addEventListener("submit", (event) => event.preventDefault(), { signal });
  bar.addEventListener("click", ({ target }) => {
    const chip = (target as Element).closest<HTMLElement>("[data-filter]");
    if (chip) {
      const key = chip.dataset.filter === "course" ? "courses" : "states", value = chip.dataset.value!, now = wanted[key];
      wanted = { ...wanted, [key]: now.includes(value) ? now.filter((id) => id !== value) : [...now, value] };
    } else if ((target as Element).closest("[data-clear]")) wanted = { ...wanted, text: (search.value = "") };
    else if ((target as Element).closest("[data-reset]")) wanted = { text: (search.value = ""), courses: [], states: [] };
    else return;
    moveRows(blocks, apply);
    // (The button pressed is gone.)
    if (!chip) search.focus({ preventScroll: true });
  }, { signal });

  search.value = wanted.text;
  apply();
  // The row of the lesson that was left is higher up now that others are out.
  if (!isIdle(wanted) && root.querySelector("[data-from]")?.getClientRects().length) showLessonLeft();

  return { root, destroy: () => lifecycle.abort() };
}
