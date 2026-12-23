// What the lesson's demos draw with, besides the people and the trees of the kit (kit/trees/view.ts): the way of a
// passenger down a big tree, the votes one by one, and the curve of the errors as the trees are added.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot } from "@/scripts/learn/kit/plot";
import { nodesOf, type TreeNode } from "@/scripts/learn/kit/trees/tree";
import { element, placeNodes } from "@/scripts/learn/kit/trees/view";
import type { Count } from "./forest";
import "./view.css";

export * from "@/scripts/learn/kit/trees/view";

type Context = Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">;

/** A share as a percentage, always with one decimal: "18,5", "17,0". */
export const percent = ({ locale }: Pick<Context, "locale">, share: number) => (100 * share).toFixed(1).replace(".", locale === "it" ? "," : ".");
/** With its sign, always: "+3", "−5". */
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
/** One after another, those of a stepper up to now. */
export const until = <S>({ index, at }: { index: number; at(i: number): S | undefined }): S[] => Array.from({ length: index + 1 }, (_, i) => at(i)!);

export function createCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  return canvas;
}

const SVG = "http://www.w3.org/2000/svg";
/** A whole tree in thin lines, and a way down it in ink, to its leaf. */
export function createWay(height: number): { element: HTMLElement; update(root: TreeNode, way: readonly TreeNode[]): void } {
  const box = element("div", "silhouette"), dot = element("i", "dot"), svg = document.createElementNS(SVG, "svg");
  box.setAttribute("aria-hidden", "true");
  box.style.height = svg.style.height = `${height}px`;
  svg.setAttribute("viewBox", `0 0 100 ${height}`);
  svg.setAttribute("preserveAspectRatio", "none");
  const [all, taken] = ["edge gone", "edge strong"].map((name) => {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("class", name);
    svg.append(path);
    return path;
  });
  box.append(svg, dot);
  return {
    element: box,
    update(root, way) {
      const nodes = nodesOf(root), places = placeNodes(nodes), deepest = Math.max(1, ...nodes.map(({ depth }) => depth));
      const y = ({ depth }: TreeNode) => 7 + (depth * (height - 14)) / deepest, at = (node: TreeNode) => `${places.get(node)} ${y(node)}`;
      all.setAttribute("d", nodes.flatMap((node) => (node.question ? [node.no!, node.yes!].map((child) => `M${at(node)}L${at(child)}`) : [])).join(""));
      taken.setAttribute("d", way.length > 1 ? `M${way.map(at).join("L")}` : "");
      Object.assign(dot.style, { left: `${places.get(way.at(-1)!)}%`, top: `${y(way.at(-1)!)}px` });
    },
  };
}

/** A square for each tree, as its vote comes: full for a yes, empty for a no. */
export function createBallots(n: number): { element: HTMLElement; update(votes: readonly number[]): void } {
  const box = element("div", "ballots", ...Array.from({ length: n }, () => element("i")));
  box.setAttribute("aria-hidden", "true");
  return {
    element: box,
    update(votes) {
      [...box.children].forEach((cell, i) => {
        cell.toggleAttribute("data-yes", votes[i] === 1);
        cell.toggleAttribute("data-no", votes[i] === 0);
        cell.toggleAttribute("data-now", i === votes.length - 1);
      });
    },
  };
}

export interface CurveOptions {
  counts(): readonly Count[];
  /** How many trees the axis has room for. */
  trees(): number;
  /** The people of the validation part. */
  fresh(): number;
  /** The errors of each tree by itself, as small marks. */
  alone?: boolean;
  /** The out-of-bag errors, as a dashed line. */
  out?: boolean;
  labels: { x: string; y: string };
  height?(): number;
}
export function createCurve(context: Context, { counts, trees, fresh, alone, out, labels, height = () => 230 }: CurveOptions): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = createCanvas();
  const plot = createPlot(canvas, {
    x: () => ({ min: 0, max: Math.max(2, trees()), label: labels.x }),
    y: { min: 10, max: 45, step: 10, label: labels.y },
    padding: { left: 30, right: 12, top: 26, bottom: 40 },
    height,
    paint(plot) {
      const all = counts(), last = all.at(-1)!;
      const line = (share: (count: Count) => number) => all.map((count, i) => ({ x: i + 1, y: Math.min(45, 100 * share(count)) }));
      plot.axes();
      if (alone) plot.points(line((count) => count.alone / fresh()), { shape: "ring", size: 6, quiet: true, packed: true });
      if (out) plot.line(line((count) => count.out / count.judged), { dashed: true });
      const errors = line((count) => count.errors / fresh());
      plot.line(errors);
      plot.points([errors.at(-1)!], { shape: "disc", size: 9 });
      if (out) plot.points([{ x: all.length, y: (100 * last.out) / last.judged }], { shape: "frame", size: 9 });
    },
  }, context);
  return { canvas, plot };
}
/** The marks of the curve's key. */
export const sign = (name: "disc" | "ring" | "frame" | "box" | "line" | "dashes") => element("i", `sign sign-${name}`);
export const keyOf = (...entries: [Node, string][]) => element("p", "demo-key votes-key", ...entries.map(([mark, text]) => element("span", "", mark, text)));
