// What the lesson's demos draw with: marks and boards, the small tree of points, the connect four grid, and the pause
// before the machine answers.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { COLUMNS, type Grid, ROWS, WIN } from "./four";
import { FIRST_END, isYours } from "./samples";
import "./view.css";

type Context = Pick<DemoContext<object, unknown>, "locale" | "signal" | "number" | "reducedMotion">;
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
export function createButton(context: Pick<Context, "signal">, text: string, act: () => void): HTMLButtonElement {
  const button = Object.assign(element("button", "game-button", text), { type: "button" });
  button.addEventListener("click", act, { signal: context.signal });
  return button;
}
/** ✕ or ○, on a square of side 1 whose corner is at x, y. */
export const markOf = (mark: number, x = 0, y = 0) =>
  mark === 1 ? `M${x + 0.22} ${y + 0.22}l0.56 0.56M${x + 0.78} ${y + 0.22}l-0.56 0.56` : `M${x + 0.2} ${y + 0.5}a0.3 0.3 0 1 0 0.6 0a0.3 0.3 0 1 0 -0.6 0`;

/** The machine answers a moment after the reader: the reader's own move is seen first. Call it at every update. */
export function createPause(context: Context, isDue: () => boolean, act: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  context.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  return () => {
    clearTimeout(timer);
    if (isDue()) timer = setTimeout(act, context.reducedMotion ? 60 : 420);
  };
}

/** How one position of the small tree is shown now. */
export interface Knot {
  text: string;
  /** What a screen reader says of it. */
  label: string;
  now?: boolean;
  /** Not looked at: skipped, or not reached yet. */
  off?: boolean;
  cut?: boolean;
  /** The branch up from here is the one whose number went up. */
  chosen?: boolean;
  still?: boolean;
}
/** The tree of points: the squares are the reader's turns, the circles the other's. `press`: every position is a button. */
export function createTree(context: Context, title: string, knot: (node: number) => Knot, press?: (node: number) => void): { element: HTMLElement; update(): void } {
  const tree = element("div", "game-tree"), lines = drawn("svg", { viewBox: "0 0 16 100", preserveAspectRatio: "none", "aria-hidden": "true" }), knots: HTMLElement[] = [], ways: SVGElement[] = [];
  tree.setAttribute("role", "group");
  tree.setAttribute("aria-label", title);
  tree.append(lines);
  const place = (node: number) => {
    const depth = Math.floor(Math.log2(node));
    return { x: ((node - 2 ** depth + 0.5) * 16) / 2 ** depth, y: 9 + depth * 27.3 };
  };
  for (let node = 1; node < 2 * FIRST_END; node++) {
    const { x, y } = place(node), up = place(node >> 1), knotted = element(press ? "button" : "span", `knot ${node >= FIRST_END ? "end" : isYours(node) ? "yours" : "other"}`);
    if (node > 1) ways[node] = drawn("path", { d: `M${up.x} ${up.y}L${x} ${y}`, "vector-effect": "non-scaling-stroke" }, lines);
    knotted.style.left = `${(x / 16) * 100}%`;
    knotted.style.top = `${y}%`;
    if (press) {
      (knotted as HTMLButtonElement).type = "button";
      knotted.addEventListener("click", () => knotted.getAttribute("aria-disabled") !== "true" && press(node), { signal: context.signal });
    } else knotted.setAttribute("role", "img");
    knots[node] = knotted;
    tree.append(knotted);
  }
  return {
    element: tree,
    update() {
      for (let node = 1; node < knots.length; node++) {
        const { text, label, now = false, off = false, cut = false, chosen = false, still = false } = knot(node), el = knots[node];
        el.textContent = text;
        el.setAttribute("aria-label", label);
        el.toggleAttribute("data-now", now);
        if (press) el.setAttribute("aria-disabled", String(still));
        for (const part of [el, ways[node]]) {
          part?.toggleAttribute("data-off", off);
          part?.toggleAttribute("data-cut", cut);
          part?.toggleAttribute("data-chosen", chosen);
        }
      }
    },
  };
}
/** What the shapes mean, over a tree. */
export function createKey(yours: string, other: string): HTMLElement {
  const key = element("p", "demo-key game-key");
  for (const [shape, text] of [["yours", yours], ["other", other]]) {
    const item = element("span");
    item.append(element("i", shape), text);
    key.append(item);
  }
  return key;
}

/** A mark as it is said: a won game has no number, only who wins it. */
export const markText = (context: Pick<Context, "number">, value: number | null, words: { win: string; lose: string }) =>
  value === null ? "–" : value >= WIN ? words.win : value <= -WIN ? words.lose : context.number(value);

export interface GridView {
  grid: Grid;
  /** Under each column. */
  marks?: string[];
  /** The columns to point at, and the cells to set off. */
  chosen?: number;
  lit?: readonly number[];
  labels: string[];
  off?: boolean;
}
/** The connect four board: a button for each column, or a picture without `press`. */
export function createGrid(context: Context, title: string, press?: (column: number) => void): { element: HTMLElement; update(view: GridView): void } {
  const board = element("div", "four-board"), columns = Array.from({ length: COLUMNS }, (_, column) => {
    const el = element(press ? "button" : "div", "four-column"), cells = Array.from({ length: ROWS }, () => element("i")), mark = element("b");
    el.append(element("small", "", String(column + 1)), ...[...cells].reverse(), mark);
    if (press) {
      (el as HTMLButtonElement).type = "button";
      el.addEventListener("click", () => el.getAttribute("aria-disabled") !== "true" && press(column), { signal: context.signal });
    } else el.setAttribute("role", "img");
    board.append(el);
    return { el, cells, mark };
  });
  board.setAttribute("role", "group");
  board.setAttribute("aria-label", title);
  return {
    element: board,
    update({ grid, marks, chosen, lit = [], labels, off = false }) {
      columns.forEach(({ el, cells, mark }, column) => {
        el.setAttribute("aria-label", labels[column]);
        el.toggleAttribute("data-chosen", column === chosen);
        if (press) el.setAttribute("aria-disabled", String(off || grid[column * ROWS + ROWS - 1] !== 0));
        mark.textContent = marks?.[column] ?? "";
        cells.forEach((cell, row) => {
          const at = column * ROWS + row;
          cell.className = grid[at] === 1 ? "yours" : grid[at] === -1 ? "other" : "";
          cell.toggleAttribute("data-lit", lit.includes(at));
        });
      });
    },
  };
}
