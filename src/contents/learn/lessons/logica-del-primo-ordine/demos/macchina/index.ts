// The prover at work by itself: a square for each clause, those of the proof told from the wasted ones at the end.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { writeClause } from "../../formula";
import { ancestors, type Line, type Order, prove, type Step } from "../../model";
import { type Problem, PROBLEMS } from "../../samples";
import { element, nameIn, whole } from "../../view";

/** The most new clauses written out at a step. */
const SHOWN = 3;

export default defineDemo({
  initial: { problem: "filled", order: "short", most: 100 },
  accepts: ({ most }) => Number.isInteger(most) && most >= 1 && most <= 100,
  text: {
    it: {
      problem: "Il ragionamento", filled: "La figura piena", kangaroo: "Il canguro", order: "Prende prima", short: "la più corta", old: "la più vecchia", squares: "Le clausole, in ordine di nascita",
      taken: "Presa", made: "Nuove", none: "nessuna", rest: "e altre {n}", waiting: "in attesa", used: "usata", useful: "nella dimostrazione", wasted: "sprecata", from: "da {a} e {b}", alone: "da {a}", empty: "clausola vuota",
      start: "Clausole date: {n}. Tutte in attesa: la macchina ne prende una alla volta.",
      step: "Giro {n}: prende la {taken} e la prova con quelle già usate. Clausole fatte finora: {made}. In attesa: {waiting}.",
      over: "Clausola vuota al giro {n}: la conclusione segue. Clausole fatte: {made}. Alla dimostrazione ne servono {useful}, sprecate {wasted}.",
      limit: " Il limite è {n}: si ferma senza risposta. Non vuol dire che la conclusione non segua.",
    },
    en: {
      problem: "The argument", filled: "The filled figure", kangaroo: "The kangaroo", order: "Takes first", short: "the shortest", old: "the oldest", squares: "The clauses, in order of birth",
      taken: "Taken", made: "New", none: "none", rest: "and {n} more", waiting: "waiting", used: "used", useful: "in the proof", wasted: "wasted", from: "from {a} and {b}", alone: "from {a}", empty: "empty clause",
      start: "Clauses given: {n}. All waiting: the machine takes one at a time.",
      step: "Round {n}: it takes {taken} and tries it with those already used. Clauses made so far: {made}. Waiting: {waiting}.",
      over: "Empty clause at round {n}: the conclusion follows. Clauses made: {made}. The proof needs {useful} of them, {wasted} are wasted.",
      limit: " The limit is {n}: it stops without an answer. That does not mean the conclusion does not follow.",
    },
  },
  steps: {
    run: ({ problem, order, most }) => prove(PROBLEMS[problem as Problem], order as Order, most),
    inputs: ["problem", "order", "most"],
    interval: 900,
  },
  mount(root, context) {
    const { store, stepper, t, locale, more } = context, say = nameIn(locale);
    const problem = createChoice(context, "problem", { label: t("problem"), options: (["filled", "kangaroo"] as const).map((value) => ({ value, text: t(value) })) });
    const order = createChoice(context, "order", { label: t("order"), options: (["short", "old"] as const).map((value) => ({ value, text: t(value) })) });
    const knobs = element("div", "knobs"), now = element("dl", "now"), squares = element("ol", "births"), legend = element("p", "legend");
    knobs.append(problem.element, order.element);
    squares.setAttribute("aria-label", t("squares"));
    const states = (["waiting", "used", "useful", "wasted"] as const).map((state) => {
      const item = element("span", "", t(state)), sample = element("i");
      sample.dataset.state = state;
      item.prepend(sample);
      return { item, end: state === "useful" || state === "wasted" };
    });
    legend.append(...states.map(({ item }) => item));
    root.append(knobs, now, squares, legend);
    const list = element("ol", "clauses proof");
    more.append(list);
    const origin = ([a, b]: number[]) => (b === undefined ? t("alone", { a: a + 1 }) : t("from", { a: a + 1, b: b + 1 }));
    const written = (lines: readonly Line[], i: number) => {
      const line = element("span", "line");
      line.append(element("b", "", `${i + 1}`), element("code", "", whole(writeClause(lines[i].clause, say))));
      if (lines[i].from.length) line.append(element("span", "origin", origin(lines[i].from)));
      return line;
    };
    return () => {
      const { problem: which } = store.get(), steps = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i) as Step), lines = steps.flatMap(({ made }) => made);
      const { taken, made } = steps.at(-1)!, used = new Set(steps.map((step) => step.taken)), end = lines.findIndex(({ clause }) => !clause.length), proof = end < 0 ? null : ancestors(lines, end);
      const given = PROBLEMS[which as Problem].length;
      problem.update();
      order.update();
      const fresh = element("dd");
      if (taken >= 0) fresh.append(...made.slice(0, SHOWN).map((_, i) => written(lines, lines.length - made.length + i)));
      if (taken < 0 || !made.length) fresh.textContent = t("none");
      if (taken >= 0 && made.length > SHOWN) fresh.append(element("span", "line rest", t("rest", { n: made.length - SHOWN })));
      const first = element("dd");
      if (taken < 0) first.textContent = t("none");
      else first.append(written(lines, taken));
      now.replaceChildren(element("dt", "", t("taken")), first, element("dt", "", t("made")), fresh);
      squares.replaceChildren(...lines.map((line, i) => {
        const el = element("li", "", `${i + 1}`);
        el.dataset.state = proof ? (proof.has(i) ? "useful" : "wasted") : used.has(i) ? "used" : "waiting";
        el.toggleAttribute("data-given", !line.from.length);
        el.toggleAttribute("data-now", !proof && (i === taken || (taken >= 0 && i >= lines.length - made.length)));
        return el;
      }));
      for (const { item, end } of states) item.hidden = end !== !!proof;
      const shown = proof ? [...proof].sort((a, b) => a - b) : Array.from({ length: given }, (_, i) => i);
      list.replaceChildren(...shown.map((i) => {
        const item = element("li");
        item.append(written(lines, i));
        return item;
      }));
    };
  },
  say({ store, stepper, t }) {
    const { problem, most } = store.get(), steps = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i) as Step), lines = steps.flatMap(({ made }) => made);
    const given = PROBLEMS[problem as Problem].length, n = stepper.index, { taken, waiting } = steps.at(-1)!, made = lines.length - given, end = lines.findIndex(({ clause }) => !clause.length);
    if (!n) return t("start", { n: given });
    if (end >= 0) {
      const useful = [...ancestors(lines, end)].filter((line) => line >= given).length;
      return t("over", { n, made, useful, wasted: made - useful });
    }
    return t("step", { n, taken: taken + 1, made, waiting }) + (stepper.done && n === most ? t("limit", { n: most }) : "");
  },
  goals: {
    /** Stopped too early: the proof is there, and it has not been found. */
    limit({ problem, order, most }) {
      return ![...prove(PROBLEMS[problem as Problem], order as Order, most)].some(({ made }) => made.some(({ clause }) => !clause.length));
    },
  },
});
