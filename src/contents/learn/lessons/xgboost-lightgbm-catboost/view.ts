// What the lesson's demos draw with: elements, tables, and work done a little at a time.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Locale } from "@/scripts/learn/kit/format";
import "./view.css";

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}
export function box(className: string, ...parts: HTMLElement[]): HTMLElement {
  const all = element("div", className);
  all.append(...parts);
  return all;
}
export function createCanvas(): HTMLCanvasElement {
  const canvas = element("canvas");
  canvas.setAttribute("aria-hidden", "true");
  return canvas;
}
/** How tall a drawing may be, with `rest` px of other things to be seen with it. */
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least: number, most: number) => Math.max(least, Math.min(most, Math.floor(room() - rest)));

/** A table with a name for each row: its head, and rows that can change. `words`: its second column is not numbers. */
export function createTable(label: string, head: string[], words = false): { element: HTMLTableElement; update(rows: string[][], now?: (row: number, cell: number) => boolean): void } {
  const table = element("table", "count-table"), body = table.createTBody();
  table.setAttribute("aria-label", label);
  table.toggleAttribute("data-words", words);
  table.createTHead().insertRow().append(...head.map((text) => (text ? Object.assign(element("th", "", text), { scope: "col" }) : element("td"))));
  return {
    element: table,
    update(rows, now = () => false) {
      body.replaceChildren(...rows.map((cells, r) => {
        const row = element("tr");
        row.append(...cells.map((text, c) => {
          const cell = c ? element("td", "", text) : Object.assign(element("th", "", text), { scope: "row" });
          cell.toggleAttribute("data-now", now(r, c));
          return cell;
        }));
        return row;
      }));
    },
  };
}

/** A whole number with its thousands marked as in the text: 1410 in Italian, 1,410 in English. */
export const big = (value: number, locale: Locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0, useGrouping: locale === "en" ? "always" : "min2" }).format(value).replace("-", "−");

/** With all its decimals, so that the numbers of a column can be compared: 3,50 and not 3,5. */
export const fixed = (value: number, digits: number, locale: Locale) => value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** ms of work in one go, so that the page stays alive. */
const SLICE = 20;
/** Takes a job on, a slice at a time, until its end; `each` hears all that a slice yielded. Returns what stops it. */
export function inSlices<T>(job: Generator<T, void>, each: (made: T[], done: boolean) => void): () => void {
  let timer = 0;
  const work = () => {
    const since = performance.now(), made: T[] = [];
    let step = job.next();
    for (; !step.done; step = job.next()) {
      made.push(step.value);
      if (performance.now() - since > SLICE) break;
    }
    if (!step.done) timer = window.setTimeout(work);
    each(made, !!step.done);
  };
  timer = window.setTimeout(work);
  return () => clearTimeout(timer);
}
