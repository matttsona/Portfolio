// What the lesson's demos draw with: elements, a sudoku grid, the four patterns that stand for colours.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import "./view.css";

const SVG = "http://www.w3.org/2000/svg";

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}
export function drawn(tag: string, attributes: Record<string, string | number>, parent?: Element): SVGElement {
  const el = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  parent?.append(el);
  return el;
}
export function createButton({ signal }: { signal: AbortSignal }, text: string, act: () => void): HTMLButtonElement {
  const button = Object.assign(element("button", "box-button", text), { type: "button" });
  button.addEventListener("click", () => button.getAttribute("aria-disabled") !== "true" && act(), { signal });
  return button;
}
/** A large number, with its thousands marked as in the text: 1475 in Italian, 1,475 in English. */
export const big = (value: number, locale: string) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0, useGrouping: locale === "en" ? "always" : "min2" }).format(value);
export const rowOf = (box: number, side: number) => Math.floor(box / side) + 1;
export const columnOf = (box: number, side: number) => (box % side) + 1;

/** How one box of a grid is shown now. */
export interface Cell {
  text?: string;
  /** What a screen reader says of it. */
  label: string;
  /** A number of the puzzle, not one found. */
  given?: boolean;
  /** The box being talked about, or chosen. */
  now?: boolean;
  /** Something is wrong here. */
  bad?: boolean;
  /** The values it can still take, small, and those it has just lost. */
  marks?: readonly number[];
  lost?: readonly number[];
}
/** A sudoku grid: every box is a button, or a picture without `press`. */
export function createGrid({ signal }: Pick<DemoContext<object, unknown>, "signal">, side: number, title: string, press?: (box: number) => void): { element: HTMLElement; update(cell: (box: number) => Cell): void } {
  const grid = element("div", `box-grid side-${side}`), block = Math.sqrt(side);
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", title);
  const cells = Array.from({ length: side * side }, (_, box) => {
    const el = element(press ? "button" : "div", "box-cell");
    if (press) {
      (el as HTMLButtonElement).type = "button";
      el.addEventListener("click", () => press(box), { signal });
    } else el.setAttribute("role", "img");
    edge(el, box, side, block);
    grid.append(el);
    return el;
  });
  return {
    element: grid,
    update(cellOf) {
      cells.forEach((el, box) => {
        const { text = "", label, given = false, now = false, bad = false, marks, lost = [] } = cellOf(box);
        el.setAttribute("aria-label", label);
        el.toggleAttribute("data-given", given);
        el.toggleAttribute("data-now", now);
        el.toggleAttribute("data-bad", bad);
        if (!marks) return void (el.textContent = text);
        // (Each small number keeps its own place: what goes away leaves a hole.)
        el.replaceChildren(...Array.from({ length: side }, (_, i) => element(lost.includes(i + 1) ? "s" : "i", "", marks.includes(i + 1) || lost.includes(i + 1) ? String(i + 1) : "")));
      });
    },
  };
}
/** The thick lines between the squares. */
export function edge(el: HTMLElement, box: number, side: number, block: number): void {
  el.toggleAttribute("data-top", box >= side && Math.floor(box / side) % block === 0);
  el.toggleAttribute("data-left", box % side > 0 && (box % side) % block === 0);
}

/** The four patterns, as fills with an id that ends in 1, 2, 3 and 4: solid, chequered, stripes, dots. */
export function addPatterns(svg: SVGElement, id: string): void {
  const defs = drawn("defs", {}, svg);
  const add = (n: number, size: number, d: string) => drawn("path", { d }, drawn("pattern", { id: `${id}${n}`, width: size, height: size, patternUnits: "userSpaceOnUse" }, defs));
  add(1, 4, "M0 0h4v4H0z");
  add(2, 8, "M0 0h4v4H0zM4 4h4v4H4z");
  add(3, 10, "M0 0h10v3H0z");
  add(4, 14, "M0 0h3v3H0zM7 7h3v3H7z");
}
