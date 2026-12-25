// The search field, the filters under it and the line that says how many are left (LessonFilters.astro): on the index
// (index-filters.ts), in the glossary and in the formula sheet (lookup.ts), which hide and show what they have.
import { isIdle, type Wanted } from "./filter";

const NOTHING: Wanted = { text: "", courses: [], states: [] };
const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter((one) => typeof one === "string") : []);

/** What was wanted before, from wherever it was kept, whatever is found there. */
export function readWanted(kept: unknown): Wanted {
  const { text, courses, states } = Object(kept) as Record<string, unknown>;
  return { text: typeof text === "string" ? text : "", courses: texts(courses), states: texts(states) };
}

export interface FilterBar {
  readonly wanted: Wanted;
  /** What is wanted, and how many are left by it. */
  show(left: number): void;
  /** Nothing wanted any more. (Without a word to `changed`.) */
  empty(): void;
}

/** `changed`: the reader wants something else. */
export function createFilterBar(bar: HTMLElement, kept: Wanted, changed: (what: "text" | "filter") => void, signal: AbortSignal): FilterBar {
  const one = <T extends HTMLElement = HTMLElement>(selector: string) => bar.querySelector<T>(selector)!;
  const search = one<HTMLInputElement>("[data-search]"), clear = one("[data-clear]"), reset = one("[data-reset]");
  const chips = [...bar.querySelectorAll<HTMLElement>("[data-filter]")];
  const known = (kind: string, ids: readonly string[]) => ids.filter((id) => chips.some(({ dataset }) => dataset.filter === kind && dataset.value === id));
  let wanted: Wanted = { text: kept.text, courses: known("course", kept.courses), states: known("state", kept.states) };
  search.value = wanted.text;

  search.addEventListener("input", () => {
    wanted = { ...wanted, text: search.value };
    changed("text");
  }, { signal });
  bar.addEventListener("submit", (event) => event.preventDefault(), { signal });
  bar.addEventListener("click", ({ target }) => {
    const chip = (target as Element).closest<HTMLElement>("[data-filter]");
    if (chip) {
      const key = chip.dataset.filter === "course" ? "courses" : "states", value = chip.dataset.value!, now = wanted[key];
      wanted = { ...wanted, [key]: now.includes(value) ? now.filter((id) => id !== value) : [...now, value] };
    } else if ((target as Element).closest("[data-clear]")) wanted = { ...wanted, text: (search.value = "") };
    else if ((target as Element).closest("[data-reset]")) wanted = { ...NOTHING, text: (search.value = "") };
    else return;
    changed(chip ? "filter" : "text");
    // (The button pressed is gone.)
    if (!chip) search.focus({ preventScroll: true });
  }, { signal });

  return {
    get wanted() { return wanted; },
    show(left) {
      const idle = isIdle(wanted);
      for (const chip of chips) chip.setAttribute("aria-pressed", String((chip.dataset.filter === "course" ? wanted.courses : wanted.states).includes(chip.dataset.value!)));
      clear.hidden = !search.value;
      reset.hidden = idle;
      one("[data-remaining]").hidden = idle || !left;
      one("[data-remaining-count]").textContent = String(left);
      one("[data-remaining-one]").hidden = left !== 1;
      one("[data-remaining-many]").hidden = left === 1;
      one("[data-none]").hidden = left > 0;
    },
    empty() {
      wanted = NOTHING;
      search.value = "";
    },
  };
}
