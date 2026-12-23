// What the lesson's demos draw with: a program with its lines numbered, the tree of a search, which grows a row at each
// step, and the map of the rivers. All of it is text and lines of the page: no canvas.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { isComparison, NOT, write, type Answer, type Step, type Term } from "./model";
import { inLanguage } from "./program";
import "./view.css";

type Context<K extends string = never> = Omit<DemoContext<any, any, K>, "store">;

export function element<T extends keyof HTMLElementTagNameMap>(tag: T, className = "", text = ""): HTMLElementTagNameMap[T] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
/** A term, or several, with the names of the reader's language. */
export const written = ({ locale }: Pick<Context, "locale">, ...terms: Term[]) => inLanguage(terms.map(write).join(", "), locale);
/** "X = adda, Y = po". */
export const settled = (context: Pick<Context, "locale">, fixed: Answer) => fixed.map(([name, value]) => `${name} = ${written(context, value)}`).join(", ");

/** One of a few texts in code, for a key of the store. */
export function createSelect(context: DemoContext<any, any, any>, key: string, { label, options }: { label: string; options: { value: string; text: string }[] }): { element: HTMLElement; update(): void } {
  const root = element("label", "rule-select"), select = document.createElement("select");
  root.append(element("span", "", label), select);
  select.append(...options.map(({ value, text }) => Object.assign(element("option", "", text), { value })));
  select.addEventListener("change", () => context.store.set({ [key]: select.value }), { signal: context.signal });
  return { element: root, update: () => void (select.value = context.store.get()[key]) };
}

/** A program as it is read: a numbered line for each clause. */
export function createProgram(context: Pick<Context, "locale">): { element: HTMLElement; update(text: string, marks?: { now?: number; left?: number[]; changed?: number[] }): void } {
  const root = element("ol", "program");
  let shown = "";
  return {
    element: root,
    update(text, { now, left = [], changed = [] } = {}) {
      const code = inLanguage(text, context.locale);
      if (code !== shown) root.replaceChildren(...code.split("\n").map((line) => {
        const item = element("li");
        item.append(element("code", "", line));
        return item;
      }));
      shown = code;
      [...root.children].forEach((line, i) => {
        line.toggleAttribute("data-now", i === now);
        line.toggleAttribute("data-left", left.includes(i));
        line.toggleAttribute("data-changed", changed.includes(i));
      });
    },
  };
}

export const searchWords = {
  it: {
    asked: "La domanda è {goal}: è il primo obiettivo da dimostrare.",
    askedMany: "La domanda ha {n} obiettivi. Si parte dal primo, {goal}.",
    back: "Si torna all’ultimo bivio. ",
    fact: "Obiettivo {goal}: la riga {n} combacia.",
    factWith: "Obiettivo {goal}: la riga {n} combacia, con {fixed}.",
    rule: "Obiettivo {goal}: combacia la testa della riga {n}, che è una regola. Al suo posto va il corpo.",
    holds: "{goal}: è vero, l’obiettivo è a posto.",
    unproved: "{inner} non si riesce a dimostrare, e quindi {goal} vale.",
    leftOne: " Bivio: resta da provare la riga {lines}.",
    leftMany: " Bivio: restano da provare le righe {lines}.",
    next: " Ora tocca a {goal}.",
    answer: " Non resta niente da dimostrare. Risposta: {answer}.",
    yes: "true",
    closed: "Obiettivo {goal}: nessuna riga combacia. Strada chiusa.",
    fails: "{goal}: è falso. Strada chiusa.",
    proved: "{inner} si dimostra, e quindi {goal} non vale. Strada chiusa.",
    overNone: "Non ci sono altri bivi, e nessuna strada è arrivata in fondo: la risposta è false.",
    overOne: "Non ci sono altri bivi: la ricerca è finita, con 1 risposta.",
    overMany: "Non ci sono altri bivi: la ricerca è finita, con {n} risposte.",
    limit: "Dopo {n} passi la fermiamo noi: Prolog andrebbe avanti.",
    unknown: "Nessuna riga del programma parla di {goal}: Prolog si ferma e segnala un errore.",
    unready: "{goal}: si possono confrontare solo due numeri già noti. Prolog si ferma e segnala un errore.",
    above: "{n} righe sopra",
    program: "Programma",
    tree: "Albero di ricerca",
    question: "Domanda",
    keyNow: "riga usata adesso", keyLeft: "righe ancora da provare",
  },
  en: {
    asked: "The question is {goal}: the first goal to prove.",
    askedMany: "The question has {n} goals. It starts from the first, {goal}.",
    back: "Back to the last fork. ",
    fact: "Goal {goal}: line {n} matches.",
    factWith: "Goal {goal}: line {n} matches, with {fixed}.",
    rule: "Goal {goal}: it matches the head of line {n}, which is a rule. The body takes its place.",
    holds: "{goal}: true, the goal is settled.",
    unproved: "{inner} cannot be proved, so {goal} holds.",
    leftOne: " A fork: line {lines} is still to be tried.",
    leftMany: " A fork: lines {lines} are still to be tried.",
    next: " Now it is the turn of {goal}.",
    answer: " Nothing is left to prove. Answer: {answer}.",
    yes: "true",
    closed: "Goal {goal}: no line matches. A dead end.",
    fails: "{goal}: false. A dead end.",
    proved: "{inner} can be proved, so {goal} does not hold. A dead end.",
    overNone: "There are no forks left, and no road got to the end: the answer is false.",
    overOne: "There are no forks left: the search is over, with 1 answer.",
    overMany: "There are no forks left: the search is over, with {n} answers.",
    limit: "After {n} steps we stop it ourselves: Prolog would go on.",
    unknown: "No line of the program is about {goal}: Prolog stops and reports an error.",
    unready: "{goal}: only two known numbers can be compared. Prolog stops and reports an error.",
    above: "{n} rows above",
    program: "Program",
    tree: "Search tree",
    question: "Question",
    keyNow: "line in use now", keyLeft: "lines still to be tried",
  },
};
type SearchWord = keyof (typeof searchWords)["it"];
type SearchContext = DemoContext<any, Step, any> & { t(key: SearchWord, values?: Record<string, string | number>): string };

/** The steps up to the present one, or to the last. */
function stepsOf({ stepper }: Pick<SearchContext, "stepper">, last = stepper.index): Step[] {
  return Array.from({ length: last + 1 }, (_, i) => stepper.at(i)!);
}
export const answersSoFar = (context: SearchContext) => stepsOf(context).flatMap(({ answer }) => (answer ? [answer] : []));
/** An answer as Prolog writes it: "X = adda", or "true" where the question has no variables. */
export const answerText = (context: SearchContext, answer: Answer) => settled(context, answer) || context.t("yes");

/** `lineOf`: the number a clause's line has on screen. */
export function saySearch(context: SearchContext, lineOf = (i: number) => i + 1): string {
  const { stepper, t } = context, step = stepper.current, { kind, goals, goal, line, left, fixed, back, answer } = step;
  const names = (term: Term) => written(context, term);
  if (kind === "asked") return goals.length > 1 ? t("askedMany", { n: goals.length, goal: names(goals[0]) }) : t("asked", { goal: names(goals[0]) });
  if (kind === "over") {
    const n = answersSoFar(context).length;
    return n > 1 ? t("overMany", { n }) : t(n ? "overOne" : "overNone");
  }
  if (kind === "limit") return t("limit", { n: stepper.index });
  if (kind === "unknown" || kind === "unready") return t(kind, { goal: names(goal!) });
  const inner = goal!.name === NOT ? names(goal!.args[0]) : "";
  if (kind === "closed") return inner ? t("proved", { goal: names(goal!), inner }) : t(isComparison(goal!) ? "fails" : "closed", { goal: names(goal!) });
  const parent = stepsOf(context).find((other) => other.node === step.parent && other.kind !== "closed")!;
  const body = goals.length - parent.goals.length + 1;
  const what = inner ? t("unproved", { goal: names(goal!), inner })
    : line === undefined ? t("holds", { goal: names(goal!) })
    : body > 0 ? t("rule", { goal: names(goal!), n: lineOf(line) })
    : t(fixed.length ? "factWith" : "fact", { goal: names(goal!), n: lineOf(line), fixed: settled(context, fixed) });
  const others = left.length ? t(left.length > 1 ? "leftMany" : "leftOne", { lines: left.map(lineOf).join(", ") }) : "";
  return `${back ? t("back") : ""}${what}${others}${answer ? t("answer", { answer: answerText(context, answer) }) : t("next", { goal: names(goals[0]) })}`;
}

/** Height of a row, px (view.css). */
const ROW = 26;
/**
 * The tree, a row for each node, in the order they are made: going down the rows is the order of the search. `room`: the
 * px it may take; with more rows than that, the first ones step aside.
 */
export function createTree(context: SearchContext, room: () => number, lineOf = (i: number) => i + 1): { element: HTMLElement; update(): void } {
  const root = element("ol", "tree"), rows: HTMLElement[] = [];
  const above = element("li", "above");
  let run: Step | undefined;
  return {
    element: root,
    update() {
      const { stepper } = context, now = stepper.current;
      // (Another run: other rows.)
      if (run !== stepper.at(0)) rows.splice(0);
      run = stepper.at(0);
      const steps = stepsOf(context), made = steps.filter(({ kind }) => kind === "used" || kind === "asked");
      const all = stepper.total === undefined ? made.length : stepsOf(context, stepper.total - 1).filter(({ kind }) => kind === "used" || kind === "asked").length;
      const most = Math.max(8, Math.floor(room() / ROW)), hidden = made.length > most ? made.length - most + 1 : 0;
      root.style.minHeight = `${Math.min(most, all) * ROW}px`;
      const deepest = Math.max(...made.map(({ depth }) => depth));
      // The first goal of every row stays whole where it can: the rest of the width is for the depth.
      const letter = Number.parseFloat(getComputedStyle(root).fontSize) * 0.6, widest = letter * (2 + Math.max(...made.map((step) => (step.answer ? answerText(context, step.answer) : written(context, step.goals[0])).length)));
      root.style.setProperty("--indent", `${Math.min(18, Math.max(3, Math.floor(((root.clientWidth || 300) - 48 - widest) / Math.max(1, deepest))))}px`);
      const ends = new Map(steps.filter(({ kind }) => kind !== "used" && kind !== "asked" && kind !== "over").map(({ node, kind }) => [node, kind]));
      const place = new Map(made.map(({ node }, i) => [node, i]));
      made.forEach((step, i) => {
        rows[i] ??= row(step);
        const item = rows[i], parent = place.get(step.parent) ?? 0, end = ends.get(step.node);
        item.style.setProperty("--up", String(i - Math.max(parent, hidden - 1)));
        item.toggleAttribute("data-now", now.kind !== "over" && step.node === now.node);
        item.dataset.end = step.answer ? "answer" : end === "closed" ? "closed" : end ? "stopped" : "";
      });
      above.textContent = hidden ? `⋮ ${context.t("above", { n: hidden })}` : "";
      root.replaceChildren(...(hidden ? [above] : []), ...rows.slice(hidden, made.length));
    },
  };

  function row(step: Step) {
    const item = element("li"), goals = element("span", "goals");
    item.style.setProperty("--depth", String(step.depth));
    if (step.line !== undefined) item.append(element("span", "line", String(lineOf(step.line))));
    if (step.answer) goals.append(element("b", "", answerText(context, step.answer)));
    else {
      goals.append(element("b", "", written(context, step.goals[0])));
      if (step.goals.length > 1) goals.append(`, ${written(context, ...step.goals.slice(1))}`);
    }
    item.append(goals);
    return item;
  }
}

/** The program and its search side by side; on a phone, one over the other. The tree takes what is left of the screen. */
export function createSearch(context: SearchContext, controls: HTMLElement[]): { elements: HTMLElement[]; update(text: string): void } {
  const { stepper, t } = context;
  const desk = element("div", "desk"), left = element("div"), right = element("div"), program = createProgram(context), key = element("p", "demo-key rule-key");
  for (const [mark, word] of [["now", "keyNow"], ["left", "keyLeft"]] as const) {
    const item = element("span");
    item.append(element("i", `mark ${mark}`), t(word));
    key.append(item);
  }
  const tree = createTree(context, () => {
    const say = context.more.parentElement?.querySelector<HTMLElement>("[data-demo-say]");
    const sentence = say ? 60 + 4 * Number.parseFloat(getComputedStyle(say).lineHeight) : 0;
    const beside = right.offsetTop < left.offsetTop + left.offsetHeight;
    return context.room() - sentence - 80 - controls.reduce((sum, el) => sum + el.offsetHeight, 0) - (beside ? 0 : left.offsetHeight);
  });
  left.append(element("p", "desk-title", t("program")), program.element);
  right.append(element("p", "desk-title", t("tree")), tree.element);
  desk.append(left, right);
  context.more.append(key);
  return {
    elements: [...controls, desk],
    update(text) {
      const { line, left } = stepper.current;
      program.update(text, { now: line, left });
      tree.update();
    },
  };
}

/** Each place on the map, and which way its water goes: the facts, in their order. */
const PLACES: Record<string, [x: number, y: number]> = {
  brembo: [92, 26], serio: [206, 26], adda: [149, 80], ticino: [40, 80], po: [149, 138], adriatico: [282, 138], tevere: [92, 196], tirreno: [206, 196],
};
const FLOWS = [["brembo", "adda"], ["serio", "adda"], ["adda", "po"], ["ticino", "po"], ["po", "adriatico"], ["tevere", "tirreno"]] as const;
const NS = "http://www.w3.org/2000/svg";
const draw = (tag: string, attributes: Record<string, string | number>, text = "") => {
  const el = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  el.textContent = text;
  return el;
};
const capital = (name: string) => name[0].toUpperCase() + name.slice(1);
/** The rivers as a drawing of arrows, not to scale. `update` takes the facts to put in evidence. */
export function createMap({ locale }: Pick<Context, "locale">, label: string): { element: SVGElement; update(lit: number[]): void } {
  const svg = draw("svg", { viewBox: "0 0 330 220", class: "river-map", role: "img", "aria-label": label }) as SVGElement;
  const arrows = FLOWS.map(([from, to]) => {
    const [a, b] = [PLACES[from], PLACES[to]], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // From the edge of one name to the edge of the other: names are wider than tall.
    const gap = (dx: number, dy: number) => Math.min(38 / Math.max(0.01, Math.abs(dx)), 14 / Math.max(0.01, Math.abs(dy)));
    const [ux, uy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], d = gap(ux, uy);
    const [x1, y1, x2, y2] = [a[0] + ux * d, a[1] + uy * d, b[0] - ux * (d + 1), b[1] - uy * (d + 1)];
    const wing = (side: number) => `${(x2 - ux * 8 + side * uy * 5).toFixed(1)},${(y2 - uy * 8 - side * ux * 5).toFixed(1)}`;
    const group = draw("g", { class: "flow" });
    group.append(draw("line", { x1, y1, x2: x2 - ux * 6, y2: y2 - uy * 6 }), draw("polygon", { points: `${x2.toFixed(1)},${y2.toFixed(1)} ${wing(1)} ${wing(-1)}` }));
    return group;
  });
  svg.append(...arrows, ...Object.entries(PLACES).map(([name, [x, y]]) => draw("text", { x, y: y + 4.5, "text-anchor": "middle" }, capital(inLanguage(name, locale)))));
  return { element: svg, update: (lit) => arrows.forEach((arrow, i) => arrow.toggleAttribute("data-on", lit.includes(i))) };
}
