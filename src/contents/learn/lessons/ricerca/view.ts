// What the lesson's demos draw with: the small map, the list of the places to look at, the results of the five methods.
// All of it is SVG and text of the page: no canvas.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { exitsOf, GOAL, LENGTHS, PLACES, ROADS, START, straight } from "./map";
import { METHODS, resultOf, roadTo, search, type Entry, type Method, type News, type Result, type Step } from "./model";
import "./view.css";

export function element<T extends keyof HTMLElementTagNameMap>(tag: T, className = "", text = ""): HTMLElementTagNameMap[T] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
const NS = "http://www.w3.org/2000/svg";
export function draw(tag: string, attributes: Record<string, string | number> = {}, text = ""): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  el.textContent = text;
  return el;
}

/** What a search on the small map runs on. */
export interface Scene {
  method: string;
  start: number;
  goal: number;
  lengths: readonly number[];
  weight: number;
}
export const SCENE: Scene = { method: "astar", start: START, goal: GOAL, lengths: LENGTHS, weight: 1 };
export const walk = ({ method, start, goal, lengths, weight }: Scene) => search(exitsOf(lengths), (place) => straight(place, goal), start, goal, method as Method, weight);

export const words = {
  it: {
    depth: "In profondità", breadth: "In ampiezza", cost: "Dijkstra", greedy: "Greedy", astar: "A*",
    method: "Metodo", start: "Partenza", goal: "Arrivo", map: "La mappa: i posti, le strade e i loro chilometri",
    from: "da {place}", km: "{g} km", guess: "stima {h}", sum: "{g} + {h} = {f}", heavy: "{g} + {w} × {h} = {f}",
    taken: "Preso", list: "Lista", empty: "vuota", more: "e altri {n}",
    begin: "Nella lista c’è solo la partenza, {place}.",
    only: "Nella lista c’è solo {place}: si prende.",
    takeDepth: "Si prende il primo della lista, {place}: è il più recente.",
    takeBreadth: "Si prende il primo della lista, {place}: è lì da più tempo.",
    takeCost: "Si prende {place}, il più vicino alla partenza: {g} km. Il secondo, {other}, è a {og} km.",
    takeGreedy: "Si prende {place}, che ha la stima più bassa: {h} km. Il secondo, {other}, ha {oh}.",
    takeAstar: "Si prende {place}, che ha la somma più bassa: {sum}. Il secondo è {other}: {osum}.",
    nothing: "Da {place} non si va in nessun posto ancora da guardare.",
    out: "Da {place}: {news}.",
    top: "Da {place}: {news}. In cima alla lista.", bottom: "Da {place}: {news}. In fondo alla lista.",
    again: "{place}, che c’era già", stays: "{place} c’è già, e resta dov’è",
    new: "{place} {was} + {road} = {g}", better: "{place} {was} + {road} = {g} (era {old})", no: "{place} {was} + {road} = {g} (ha già {old})",
    arrived: "{place} è l’arrivo: {road}. Sono {sum} km. Posti guardati: {n}.",
    lost: "La lista è vuota: con le strade aperte a {goal} non si arriva.",
    keyTaken: "già preso, e quando", keyList: "nella lista", keyGoal: "arrivo", keyGuess: "stima di quanto manca",
  },
  en: {
    depth: "Depth first", breadth: "Breadth first", cost: "Dijkstra", greedy: "Greedy", astar: "A*",
    method: "Method", start: "Start", goal: "Goal", map: "The map: the places, the roads and their kilometres",
    from: "from {place}", km: "{g} km", guess: "estimate {h}", sum: "{g} + {h} = {f}", heavy: "{g} + {w} × {h} = {f}",
    taken: "Taken", list: "List", empty: "empty", more: "and {n} more",
    begin: "The list holds only the start, {place}.",
    only: "The list holds only {place}: it is taken.",
    takeDepth: "The first of the list is taken, {place}: it is the most recent.",
    takeBreadth: "The first of the list is taken, {place}: it has been there longest.",
    takeCost: "{place} is taken, the nearest to the start: {g} km. The second, {other}, is at {og} km.",
    takeGreedy: "{place} is taken, with the lowest estimate: {h} km. The second, {other}, has {oh}.",
    takeAstar: "{place} is taken, with the lowest sum: {sum}. The second is {other}: {osum}.",
    nothing: "From {place} there is nowhere left to look at.",
    out: "From {place}: {news}.",
    top: "From {place}: {news}. On top of the list.", bottom: "From {place}: {news}. At the bottom of the list.",
    again: "{place}, already there", stays: "{place} is there already, and stays where it is",
    new: "{place} {was} + {road} = {g}", better: "{place} {was} + {road} = {g} (it was {old})", no: "{place} {was} + {road} = {g} (it has {old})",
    arrived: "{place} is the goal: {road}. That makes {sum} km. Places looked at: {n}.",
    lost: "The list is empty: with the roads that are open, {goal} cannot be reached.",
    keyTaken: "already taken, and when", keyList: "in the list", keyGoal: "goal", keyGuess: "estimate of what is left",
  },
};
type Word = keyof (typeof words)["it"];
/** A demo that has these words among its own. */
export type SearchContext<S = Step> = DemoContext<any, S, any> & { t(key: Word, values?: Record<string, string | number>): string };

export const nameOf = ({ locale }: Pick<SearchContext, "locale">, place: number) => PLACES[place].name[locale];
/** "4 + 8 = 12", or with the estimate's weight "4 + 3 × 8 = 28". */
export function sumOf({ store, t }: SearchContext<any>, { g, h }: { g: number; h: number }): string {
  const w = store.get().weight as number;
  return t(w === 1 ? "sum" : "heavy", { g, h, w, f: g + w * h });
}
/** What an entry is ordered by, as the method sees it. */
function measure(context: SearchContext<any>, entry: Entry): string {
  const method = context.store.get().method as Method;
  return method === "cost" ? context.t("km", { g: entry.g }) : method === "greedy" ? context.t("guess", { h: entry.h }) : method === "astar" ? sumOf(context, entry) : "";
}

/** The entries taken up to the present step. */
export function takenSoFar({ stepper }: Pick<DemoContext<any, Step>, "stepper">): Entry[] {
  return Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!).filter(({ kind }) => kind === "taken" || kind === "arrived").map(({ now }) => now);
}

/** The sentence of a step on the small map. */
export function sayStep(context: SearchContext): string {
  const { stepper, store, t } = context, { kind, now, list, news, round } = stepper.current, { method, lengths, goal } = store.get() as Scene;
  const place = nameOf(context, now.place), blind = method === "depth" || method === "breadth";
  if (kind === "start") return t("begin", { place });
  if (kind === "empty") return t("lost", { goal: nameOf(context, goal) });
  if (kind === "arrived") {
    const road = roadTo(now, takenSoFar(context));
    const parts = road.slice(1).map((to, i) => lengths[roadBetween(road[i], to)]);
    return t("arrived", { place, road: road.map((at) => nameOf(context, at)).join(" → "), sum: parts.length > 1 ? `${parts.join(" + ")} = ${now.g}` : now.g, n: round });
  }
  if (kind === "taken") {
    const [second] = list;
    if (!second) return t("only", { place });
    if (method === "depth") return t("takeDepth", { place });
    if (method === "breadth") return t("takeBreadth", { place });
    const other = nameOf(context, second.place);
    if (method === "cost") return t("takeCost", { place, g: now.g, other, og: second.g });
    if (method === "greedy") return t("takeGreedy", { place, h: now.h, other, oh: second.h });
    return t("takeAstar", { place, sum: sumOf(context, now), other, osum: sumOf(context, second) });
  }
  if (!news.length) return t("nothing", { place });
  if (blind) {
    const put = news.filter(({ kept }) => kept !== "no").map((item) => (item.kept === "better" ? t("again", { place: nameOf(context, item.place) }) : nameOf(context, item.place)));
    const same = news.filter(({ kept }) => kept === "no").map((item) => t("stays", { place: nameOf(context, item.place) }));
    return put.length ? `${t(method === "depth" ? "top" : "bottom", { place, news: put.join(", ") })}${same.map((text) => ` ${text}.`).join("")}` : t("out", { place, news: same.join("; ") });
  }
  return t("out", { place, news: news.map((item) => written(item)).join("; ") });

  function written({ place: to, kept, g, was }: News): string {
    return t(kept, { place: nameOf(context, to), was: now.g, road: g - now.g, g, old: was ?? 0 });
  }
}
export const roadBetween = (a: number, b: number) => ROADS.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));

/** px of the drawing for a kilometre, and its margins. */
const KM = 25, LEFT = 40, TOP = 26;
const at = (place: number): [x: number, y: number] => [LEFT + PLACES[place].x * KM, TOP + PLACES[place].y * KM];
/** Where a name goes, next to its place: [dx, dy, anchor]. */
const LABELS: [number, number, string][] = [[-38, 26, "start"], [21, -18, "end"], [0, -15, "middle"], [4, 26, "middle"], [-16, 5, "end"], [16, 5, "start"], [10, -14, "middle"], [-2, 27, "middle"], [-16, 5, "end"], [16, 5, "start"]];

export interface MapState {
  start: number;
  goal: number;
  lengths: readonly number[];
  /** The places taken, in order; those in the list. */
  taken?: number[];
  list?: number[];
  now?: number;
  /** The roads that have led to them, and the road in evidence. */
  tree?: number[];
  road?: number[];
  /** The road being changed. */
  chosen?: number;
  /** Estimates written beside the names. */
  guesses?: boolean;
  /** A straight line from here to the goal. */
  line?: number;
}
/** The small map. `onRoad`: a road can be touched. */
export function createMap(context: Pick<SearchContext, "locale" | "signal">, label: string, onRoad?: (road: number) => void): { element: SVGElement; update(state: MapState): void } {
  const svg = draw("svg", { viewBox: "-8 0 372 192", class: "way-map", role: "img", "aria-label": label });
  const roads = ROADS.map(([a, b], i) => {
    const [[x1, y1], [x2, y2]] = [at(a), at(b)], group = draw("g", { class: "road" });
    const length = draw("text", { x: (x1 + x2) / 2, y: (y1 + y2) / 2 + 4.5, "text-anchor": "middle", class: "length" });
    group.append(draw("line", { x1, y1, x2, y2, class: "way" }));
    if (onRoad) {
      const hit = draw("line", { x1, y1, x2, y2, class: "hit" });
      hit.addEventListener("click", () => onRoad(i), { signal: context.signal });
      group.append(hit);
    }
    svg.append(group);
    return { group, length };
  });
  svg.append(...roads.map(({ length }) => length));
  const line = draw("line", { class: "flight" });
  svg.append(line);
  const places = PLACES.map((_, i) => {
    const [x, y] = at(i), [dx, dy, anchor] = LABELS[i], group = draw("g", { class: "place" });
    const number = draw("text", { x, y: y + 4.5, "text-anchor": "middle", class: "order" }), name = draw("text", { x: x + dx, y: y + dy, "text-anchor": anchor, class: "name" });
    group.append(draw("circle", { cx: x, cy: y, r: 13.5, class: "aim" }), draw("circle", { cx: x, cy: y, r: 10, class: "dot" }), number, name);
    svg.append(group);
    return { group, number, name };
  });
  return {
    element: svg,
    update({ start, goal, lengths, taken = [], list = [], now, tree = [], road = [], chosen, guesses, line: from }) {
      const on = new Set(road.slice(1).map((to, i) => roadBetween(road[i], to)));
      roads.forEach(({ group, length }, i) => {
        group.toggleAttribute("data-closed", !lengths[i]);
        group.toggleAttribute("data-tree", tree.includes(i));
        group.toggleAttribute("data-road", on.has(i));
        for (const el of [group, length]) el.toggleAttribute("data-chosen", i === chosen);
        length.textContent = lengths[i] ? String(lengths[i]) : "✕";
      });
      places.forEach(({ group, number, name }, i) => {
        const order = taken.indexOf(i);
        group.toggleAttribute("data-taken", order >= 0);
        group.toggleAttribute("data-list", list.includes(i));
        group.toggleAttribute("data-now", i === now);
        group.toggleAttribute("data-goal", i === goal);
        group.toggleAttribute("data-start", i === start);
        number.textContent = order >= 0 ? String(order + 1) : "";
        name.textContent = `${PLACES[i].name[context.locale]}${guesses ? ` ≈${straight(i, goal)}` : ""}`;
      });
      line.toggleAttribute("data-on", from !== undefined && from !== goal);
      if (from !== undefined) {
        const [[x1, y1], [x2, y2]] = [at(from), at(goal)];
        for (const [name, value] of Object.entries({ x1, y1, x2, y2 })) line.setAttribute(name, String(value));
      }
    },
  };
}
/** What the map shows at a step of a search. */
export function mapState(context: SearchContext): MapState {
  const { stepper, store } = context, { kind, now, list } = stepper.current, { method, start, goal, lengths } = store.get() as Scene;
  const taken = takenSoFar(context);
  return {
    start, goal, lengths, taken: taken.map(({ place }) => place), list: list.map(({ place }) => place), now: kind === "start" ? undefined : now.place,
    tree: [...taken, ...list].filter(({ from }) => from >= 0).map(({ place, from }) => roadBetween(place, from)),
    road: kind === "arrived" ? roadTo(now, taken) : [], guesses: method === "greedy" || method === "astar",
  };
}

/** The key to the map's marks, after the sentence. */
export function createKey({ t, more }: Pick<SearchContext, "t" | "more">, guesses = false): void {
  const key = element("p", "way-key");
  for (const [mark, word] of [["taken", "keyTaken"], ["list", "keyList"], ["goal", "keyGoal"], ...(guesses ? [["guess", "keyGuess"]] : [])] as [string, Word][]) {
    const item = element("span"), sign = element("i", mark, mark === "taken" ? "1" : mark === "guess" ? "≈8" : "");
    item.append(sign, t(word));
    key.append(item);
  }
  more.append(key);
}

/** The list, first to be taken first, under the place taken now. */
export function createList(context: SearchContext): { element: HTMLElement; update(): void } {
  const { stepper, t } = context;
  const root = element("div", "way-list"), now = element("p", "now"), title = element("p", "title"), rows = element("ol");
  root.append(now, title, rows);
  const fill = (el: HTMLElement, entry: Entry) => {
    const measured = measure(context, entry);
    el.replaceChildren(element("b", "", nameOf(context, entry.place)), ...(measured ? [element("span", "measure", measured)] : []), ...(entry.from >= 0 ? [element("span", "from", t("from", { place: nameOf(context, entry.from) }))] : []));
  };
  return {
    element: root,
    update() {
      const { kind, now: taken, list, news } = stepper.current;
      let widest = 1;
      for (let i = 0; stepper.at(i); i++) widest = Math.max(widest, stepper.at(i)!.list.length);
      root.style.setProperty("--rows", String(widest));
      if (kind === "start") now.replaceChildren("–");
      else fill(now, taken);
      now.prepend(element("i", "", t("taken")));
      title.textContent = list.length ? t("list") : `${t("list")}: ${t("empty")}`;
      rows.replaceChildren(...list.map((entry) => {
        const row = element("li");
        fill(row, entry);
        row.toggleAttribute("data-new", news.some(({ place, kept }) => place === entry.place && kept !== "no"));
        return row;
      }));
    },
  };
}

/** A search on the small map: the controls, the map and the list. */
export function mountSearch(root: HTMLElement, context: SearchContext, controls: { element: HTMLElement; update(): void }[] = [], guesses = false): () => void {
  const map = createMap(context, context.t("map")), list = createList(context), desk = element("div", "way-desk");
  desk.append(map.element, list.element);
  root.append(...controls.map((control) => control.element), desk);
  createKey(context, guesses);
  return () => {
    controls.forEach((control) => control.update());
    map.update(mapState(context));
    list.update();
  };
}

/** One of several values for a key of the store. `other`: a key that must differ; given its value, the two change places. */
export function createSelect(context: DemoContext<any, any, any>, key: string, label: string, options: { value: string | number; text: string }[], other?: string): { element: HTMLElement; update(): void } {
  const root = element("label", "way-select"), select = element("select");
  root.append(element("span", "", label), select);
  select.append(...options.map(({ value, text }) => Object.assign(element("option", "", text), { value: String(value) })));
  select.addEventListener("change", () => {
    const { value } = options[select.selectedIndex], before = context.store.get();
    context.store.set({ [key]: value, ...(other && before[other] === value ? { [other]: before[key] } : {}) });
  }, { signal: context.signal });
  return { element: root, update: () => void (select.value = String(context.store.get()[key])) };
}

/** The five methods with what each finds: choosing one is choosing the search to watch. */
export function createResults(context: SearchContext<any>, unit: (length: number) => string, looked: (n: number) => string, none: string, run: (method: Method) => Result): { element: HTMLElement; update(): void } {
  const { store, t, signal } = context, group = `way-${groups++}`;
  const root = element("fieldset", "way-results");
  root.append(element("legend", "", t("method")));
  const rows = METHODS.map((method) => {
    const row = element("label"), input = Object.assign(element("input"), { type: "radio", name: group, value: method }), name = element("b"), length = element("span"), count = element("span");
    input.addEventListener("change", () => store.set({ method }), { signal });
    row.append(input, name, length, count);
    root.append(row);
    return { method, input, name, length, count };
  });
  let last: unknown[] = [];
  return {
    element: root,
    update() {
      const { method: _, road: __, ...state } = store.get(), now = Object.values(state);
      const changed = now.some((value, i) => value !== last[i]);
      last = now;
      for (const { method, input, name, length, count } of rows) {
        input.checked = method === store.get().method;
        if (!changed) continue;
        const result = run(method);
        name.textContent = `${t(method)}${method === "astar" && state.weight !== 1 ? ` (${context.locale === "it" ? "peso" : "weight"} ${state.weight})` : ""}`;
        length.textContent = result.road.length ? unit(result.length) : none;
        count.textContent = looked(result.looked);
      }
    },
  };
}
/** Beside the drawing where there is room; on a phone after the sentence, so that the map and the step share the screen. */
export function placeResults({ more, signal }: Pick<SearchContext, "more" | "signal">, side: HTMLElement, results: HTMLElement): void {
  const wide = matchMedia("(min-width: 700px)"), place = () => (wide.matches ? side.append(results) : more.prepend(results));
  place();
  wide.addEventListener("change", place, { signal });
}
let groups = 0;
export const resultOn = (scene: Scene) => resultOf(walk(scene));
