// What the lessons on trees draw with: people as marks (a full disc survived, an empty ring died), the tree with its
// groups inside, and the outline of a tree too big for that.
// (Made of elements, not of a canvas: the texts are the page's, and the colours follow the theme by themselves.)
import type { DemoContext } from "../demo";
import { gini, majority, type Passenger, type Question, type TreeNode } from "./tree";
import { AGE, CLASS, WOMAN } from "./passengers";
import "./view.css";

/** The words every demo needs. */
export const words = {
  it: {
    survived: "sopravvissuto", died: "morto", answers: "S, M: risposta", s: "S", m: "M", yes: "sì", no: "no",
    woman: "donna?", third: "3ª classe?", second: "2ª o 3ª classe?", age: "età ≥ {t}?", relatives: "familiari ≥ {t}?",
    oneSurvived: "1 sopravvissuto", manySurvived: "{n} sopravvissuti", oneDied: "1 morto", manyDied: "{n} morti", both: "{s} e {d}",
    aWoman: "donna", aMan: "uomo", years: "{class}ª cl., {age}| anni", oneYear: "{class}ª cl., 1| anno", gini: "G {g}", oneError: "1 errore", manyErrors: "{n} errori",
  },
  en: {
    survived: "survived", died: "died", answers: "S, D: answer", s: "S", m: "D", yes: "yes", no: "no",
    woman: "a woman?", third: "3rd class?", second: "2nd or 3rd class?", age: "age ≥ {t}?", relatives: "relatives ≥ {t}?",
    oneSurvived: "1 survived", manySurvived: "{n} survived", oneDied: "1 died", manyDied: "{n} died", both: "{s} and {d}",
    aWoman: "woman", aMan: "man", years: "|class |{class},| age| {age}", oneYear: "|class |{class},| age| 1", gini: "G {g}", oneError: "1 error", manyErrors: "{n} errors",
  },
};
export type Word = keyof (typeof words)["it"];
export type Context = Omit<DemoContext<object, unknown, Word>, "store" | "stepper">;
type Text = Pick<Context, "t">;

export function element(tag: string, className = "", ...inside: (string | Node)[]): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  el.append(...inside);
  return el;
}
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const survivors = (people: readonly Passenger[]) => people.filter(({ y }) => y === 1).length;

export function questionText({ t }: Text, { k, t: threshold }: Question): string {
  if (k === WOMAN) return t("woman");
  if (k === CLASS) return t(threshold < 2 ? "second" : "third");
  return t(k === AGE ? "age" : "relatives", { t: threshold });
}
/** "4 sopravvissuti e 1 morto". */
export function countText({ t }: Text, people: readonly Passenger[]): string {
  const s = survivors(people), d = people.length - s;
  return t("both", { s: s === 1 ? t("oneSurvived") : t("manySurvived", { n: s }), d: d === 1 ? t("oneDied") : t("manyDied", { n: d }) });
}
export const errorText = ({ t }: Text, n: number) => (n === 1 ? t("oneError") : t("manyErrors", { n }));
/** Between bars, the words that go where there is no room for them (view.css). */
export const personParts = ({ t }: Text, { x }: Passenger) => t(x[AGE] === 1 ? "oneYear" : "years", { class: x[CLASS], age: x[AGE] }).split("|");
export const personText = (context: Text, person: Passenger) => personParts(context, person).join("");

export const mark = (y: number) => element("i", y ? "person survived" : "person died");
/** Survivors first. */
export const inOrder = (people: readonly Passenger[]) => [...people].sort((a, b) => b.y - a.y);
export const marks = (people: readonly Passenger[]) => element("span", "marks", ...inOrder(people).map(({ y }) => mark(y)));

export function createKey(context: Context, { answers = false }: { answers?: boolean } = {}): HTMLElement {
  const key = element("p", "demo-key people-key");
  key.append(element("span", "", mark(1), context.t("survived")), element("span", "", mark(0), context.t("died")));
  if (answers) key.append(element("span", "", context.t("answers")));
  return key;
}

/** Where each node goes, from 0 to 100 across: the leaves at equal distances, a question over the middle of its two. */
export function placeNodes(nodes: readonly TreeNode[]): Map<TreeNode, number> {
  const places = new Map<TreeNode, number>();
  const leaves = nodes.filter((node) => !node.question).length;
  let next = 0;
  const place = (node: TreeNode): number => {
    const x = node.question ? (place(node.no!) + place(node.yes!)) / 2 : (100 * (next++ + 0.5)) / leaves;
    places.set(node, x);
    return x;
  };
  place(nodes[0]);
  return places;
}
const SVG = "http://www.w3.org/2000/svg";
function lines(height: number): { svg: SVGSVGElement; path(name: string): SVGPathElement } {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", `0 0 100 ${height}`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.style.height = `${height}px`;
  return {
    svg,
    path(name) {
      const path = document.createElementNS(SVG, "path");
      path.setAttribute("class", name);
      svg.append(path);
      return path;
    },
  };
}

export interface TreeState {
  /** How many nodes, in the order of nodesOf, have had their turn. All of them, if left out. */
  done?: number;
  /** The node the step is about. */
  now?: TreeNode;
  /** The way of a passenger down the tree: the rest steps back. */
  path?: readonly TreeNode[];
  /** Numbers in place of marks: too many people. */
  counts?: boolean;
  /** Questions to set apart. */
  apart?: ReadonlySet<TreeNode>;
}
/** The height of a level, px. */
const LEVEL = 90, LEVEL_COUNTS = 90;
/** The last level asks nothing: it is shorter. */
const LAST = 66, LAST_COUNTS = 78;

/** The tree with its groups inside. `nodes`: those of nodesOf, for the tree as it will be when it is finished. */
export function createTree(context: Context): { element: HTMLElement; update(nodes: readonly TreeNode[], state?: TreeState): void } {
  const root = element("div", "tree");
  root.setAttribute("aria-hidden", "true");
  let before = new Set<string>();
  return {
    element: root,
    update(nodes, { done = nodes.length, now, path, counts = false, apart } = {}) {
      const level = counts ? LEVEL_COUNTS : LEVEL, height = Math.max(...nodes.map(({ depth }) => depth)) * level + (counts ? LAST_COUNTS : LAST);
      const places = placeNodes(nodes), index = new Map(nodes.map((node, i) => [node, i])), parents = new Map<TreeNode, TreeNode>();
      for (const node of nodes) if (node.question) parents.set(node.no!, node).set(node.yes!, node);
      const { svg, path: draw } = lines(height), plain = draw("edge"), strong = draw("edge strong");
      const boxes: HTMLElement[] = [], seen = new Set<string>();
      const d = { plain: "", strong: "" };
      nodes.forEach((node, i) => {
        const parent = parents.get(node);
        if (parent && index.get(parent)! >= done) return;
        const x = places.get(node)!, top = node.depth * level, onPath = path?.includes(node);
        if (parent) {
          const from = places.get(parent)!, bend = top - 6;
          d[onPath ? "strong" : "plain"] += `M${from} ${top - level + 20}V${bend}H${x}V${top + 8}`;
        }
        const box = element("div", "node");
        const width = node.question ? Math.abs(places.get(node.yes!)! - places.get(node.no!)!) : 100 / nodes.filter(({ question }) => !question).length;
        Object.assign(box.style, { left: `${x}%`, top: `${top}px`, width: `${Math.max(width, 100 / nodes.length)}%` });
        if (parent) box.append(element("span", "side", context.t(node === parent.yes ? "yes" : "no")));
        if (counts) {
          const bar = element("i", "share");
          bar.style.setProperty("--share", `${(100 * survivors(node.people)) / node.people.length}%`);
          box.append(bar, element("span", "g", `${survivors(node.people)} + ${node.people.length - survivors(node.people)}`));
        } else box.append(marks(node.people), element("span", "g", context.t("gini", { g: context.number(gini(node.people), 3) })));
        const judged = i < done;
        if (judged && node.question) box.append(element("b", "question", questionText(context, node.question)));
        if (judged && !node.question) box.append(element("b", "answer", context.t(majority(node.people) ? "s" : "m")));
        box.toggleAttribute("data-now", node === now);
        box.toggleAttribute("data-back", path !== undefined && !onPath);
        box.toggleAttribute("data-apart", apart?.has(node) ?? false);
        // What was not there a step ago comes out of its parent.
        const name = `${i} ${judged}`;
        seen.add(name);
        if (before.size && !before.has(name)) box.classList.add(before.has(`${i} false`) ? "judged" : "born");
        boxes.push(box);
      });
      plain.setAttribute("d", d.plain);
      strong.setAttribute("d", d.strong);
      root.style.height = `${height}px`;
      root.replaceChildren(svg, ...boxes);
      before = seen;
    },
  };
}

/** The outline of a big tree: the branches that are there, those that are not (any more, or not yet), and one node. */
export function createOutline(): { element: HTMLElement; update(nodes: readonly TreeNode[], has: (node: TreeNode) => boolean, height: number, now?: TreeNode): void } {
  const root = element("div", "silhouette"), dot = element("i", "dot");
  root.setAttribute("aria-hidden", "true");
  let known: { nodes: readonly TreeNode[]; places: Map<TreeNode, number> } | undefined;
  return {
    element: root,
    update(nodes, has, height, now) {
      if (known?.nodes !== nodes) known = { nodes, places: placeNodes(nodes) };
      const { places } = known, deepest = Math.max(...nodes.map(({ depth }) => depth)), y = (node: TreeNode) => 5 + (node.depth * (height - 10)) / deepest;
      const { svg, path } = lines(height), gone = path("edge gone"), there = path("edge strong");
      const d = { gone: "", there: "" };
      for (const node of nodes) {
        if (!node.question) continue;
        const key = has(node) ? "there" : "gone";
        for (const child of [node.no!, node.yes!]) d[key] += `M${places.get(node)} ${y(node)}L${places.get(child)} ${y(child)}`;
      }
      gone.setAttribute("d", d.gone);
      there.setAttribute("d", d.there);
      root.style.height = `${height}px`;
      root.replaceChildren(svg);
      if (now) {
        Object.assign(dot.style, { left: `${places.get(now)}%`, top: `${y(now)}px` });
        root.append(dot);
      }
    },
  };
}
