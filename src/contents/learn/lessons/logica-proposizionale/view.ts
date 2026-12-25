// What the lesson's demos are built with: truth tables, and buttons. True is a full cell, false an empty one.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Locale } from "@/scripts/learn/kit/format";
import "./view.css";

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, name = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (name) el.className = name;
  el.textContent = text;
  return el;
}
export function drawn(tag: string, attributes: Record<string, string | number> = {}): SVGElement {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  return el;
}
export function button({ signal }: Pick<DemoContext<object, unknown>, "signal">, name: string, press: () => void): HTMLButtonElement {
  const el = element("button", name);
  el.type = "button";
  el.addEventListener("click", press, { signal });
  return el;
}

/** How true and false are written. */
export const VALUES: Record<Locale, readonly [string, string]> = { it: ["V", "F"], en: ["T", "F"] };
/** Full for true, empty for false; with nothing in it yet, a dot. */
export function show(cell: HTMLElement, value: boolean | null, locale: Locale): void {
  cell.textContent = value === null ? "·" : VALUES[locale][value ? 0 : 1];
  cell.dataset.value = value === null ? "" : String(value);
}

export interface TableRow {
  cells: (boolean | null)[];
  /** The case being looked at; one that no longer counts. */
  now?: boolean;
  out?: boolean;
  /** A mark at the end of the row. */
  mark?: string;
}
/** A truth table. The last heads, after `letters` of them, are what is worked out: a line sets them apart. */
export function createTable(locale: Locale, label: string): { element: HTMLElement; update(heads: readonly string[], letters: number, rows: readonly TableRow[], marks?: string): void } {
  const table = element("table", "truth"), head = element("thead"), body = element("tbody");
  table.setAttribute("aria-label", label);
  table.append(head, body);
  return {
    element: table,
    update(heads, letters, rows, marks) {
      const top = element("tr");
      const titles = heads.map((text, i) => {
        const cell = element("th", i === letters ? "worked" : "", text);
        cell.scope = "col";
        return cell;
      });
      if (marks !== undefined) {
        const cell = element("td", "mark");
        cell.append(element("span", "sr-only", marks));
        titles.push(cell as HTMLTableCellElement as HTMLTableCellElement & { scope: string });
      }
      top.append(...titles);
      head.replaceChildren(top);
      body.replaceChildren(...rows.map(({ cells, now, out, mark }) => {
        const row = element("tr");
        row.toggleAttribute("data-now", now ?? false);
        row.toggleAttribute("data-out", out ?? false);
        row.append(...cells.map((value, i) => {
          const cell = element("td", i === letters ? "worked" : "");
          show(cell, value, locale);
          return cell;
        }));
        if (marks !== undefined) row.append(element("td", "mark", mark ?? ""));
        return row;
      }));
    },
  };
}
/** "A, B e C": a list as it is said. */
export const listOf = (items: readonly string[], and: string) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`);
/** 2⁴⁰. */
export const raised = (power: number) => `2${[...String(power)].map((digit) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[+digit]).join("")}`;
