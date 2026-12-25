// The solver at work on some clauses (the island's, or the reader's), one value at a time.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { clauses, solve, split, type Step } from "../../model";
import { endOf } from "../../samples";
import { element, listOf } from "../../view";

const MOST_LETTERS = 5, MOST_CLAUSES = 10;
const name = (letter: number) => "ABCDE"[Math.abs(letter) - 1];
const sign = (letter: number) => `${letter < 0 ? "¬" : ""}${name(letter)}`;
const lettersIn = (flat: readonly number[]) => new Set(flat.filter(Boolean).map(Math.abs)).size;
/** The last road known when this one is shown. */
const LINES = 3;

export default defineDemo({
  initial: { clauses },
  accepts({ clauses }) {
    const all = split(clauses);
    return clauses.at(-1) === 0 && all.length <= MOST_CLAUSES && all.every((clause) => clause.length > 0) && clauses.every((letter) => Math.abs(letter) <= MOST_LETTERS);
  },
  text: {
    it: {
      clauses: "Le clausole", roads: "Le strade", or: "∨",
      start: "Clausole: {clauses}. Lettere: {letters}. La tavola avrebbe {rows} righe.",
      forced: "In una clausola resta solo {sign}: {name} deve essere {value}.", guess: "Nessuna clausola ha una lettera sola. Proviamo {name} vera.", other: "Con {name} vera non c’era soluzione. Proviamo {name} falsa.",
      dead: " Ma ora una clausola non può più essere vera: strada chiusa.", never: " Le strade sono finite: queste clausole non si possono soddisfare. Strade provate {n}, contro {rows} righe della tavola.",
      found: " Tutte le clausole sono vere: {values}. Strade provate {n}, contro {rows} righe della tavola.", free: " Le altre lettere possono valere come vuoi.",
      true: "vera", false: "falsa", and: "e", none: "Nessun valore ancora",
    },
    en: {
      clauses: "The clauses", roads: "The roads", or: "∨",
      start: "Clauses: {clauses}. Letters: {letters}. The table would have {rows} rows.",
      forced: "One clause has only {sign} left: {name} must be {value}.", guess: "No clause has a single letter. Let us try {name} true.", other: "With {name} true there was no solution. Let us try {name} false.",
      dead: " But now one clause can no longer be true: dead end.", never: " There are no roads left: these clauses cannot be satisfied. Roads tried {n}, against {rows} rows of the table.",
      found: " All the clauses are true: {values}. Roads tried {n}, against {rows} rows of the table.", free: " The other letters can have any value.",
      true: "true", false: "false", and: "and", none: "No value yet",
    },
  },
  steps: {
    run: ({ clauses }) => solve(split(clauses)),
    inputs: ["clauses"],
    interval: 2000,
  },
  mount(root, context) {
    const { store, stepper, t } = context;
    const list = element("ul", "clauses"), roads = element("ol", "roads");
    list.setAttribute("aria-label", t("clauses"));
    roads.setAttribute("aria-label", t("roads"));
    root.append(list, roads);
    return () => {
      const { left, given } = stepper.current as Step;
      const single = left.some((clause) => !clause.length) ? undefined : left.find((clause) => clause.length === 1);
      let marked = false;
      list.replaceChildren(...split(store.get().clauses).map((clause) => {
        const item = element("li"), met = clause.some((letter) => given.includes(letter)), open = clause.filter((letter) => !given.includes(-letter));
        // (Only the first clause with one letter left: it is the one the solver takes.)
        const next = !met && !marked && single !== undefined && open.length === 1 && open[0] === single[0];
        marked ||= next;
        item.dataset.state = met ? "met" : !open.length ? "dead" : next ? "single" : "open";
        clause.forEach((letter, i) => {
          if (i) item.append(` ${t("or")} `);
          item.append(element(given.includes(-letter) ? "s" : "span", given.includes(letter) ? "true" : "", sign(letter)));
        });
        return item;
      }));
      const ends = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i) as Step).filter((step, i) => i === stepper.index || endOf(step));
      const shown = ends.slice(-LINES);
      roads.style.setProperty("counter-reset", `road ${ends.length - shown.length}`);
      roads.replaceChildren(...shown.map((step) => {
        const line = element("li"), end = endOf(step);
        line.append(...(step.given.length ? step.given.map((letter) => element("span", letter > 0 ? "yes" : "no", sign(letter))) : [element("span", "none", t("none"))]));
        if (end) line.append(element("b", "", end === "dead" ? "✗" : "✓"));
        return line;
      }));
    };
  },
  say({ store, stepper, t }) {
    const step = stepper.current as Step, { given, why } = step, flat = store.get().clauses, rows = 2 ** lettersIn(flat), last = given.at(-1) ?? 0, end = endOf(step);
    if (why === "start") return t("start", { clauses: split(flat).length, letters: lettersIn(flat), rows });
    const said = t(why, { sign: sign(last), name: name(last), value: t(last > 0 ? "true" : "false") });
    if (!end) return said;
    const n = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i) as Step).filter(endOf).length;
    if (end === "dead") return said + t("dead") + (stepper.done ? t("never", { n, rows }) : "");
    const values = listOf([...given].sort((a, b) => Math.abs(a) - Math.abs(b)).map((letter) => `${name(letter)} ${t(letter > 0 ? "true" : "false")}`), t("and"));
    return said + t("found", { values, n, rows }) + (given.length < lettersIn(flat) ? t("free") : "");
  },
  goals: {
    /** Clauses that nobody can satisfy, with two letters at least. */
    never({ clauses }) {
      const run = solve(split(clauses));
      let step = run.next();
      while (!step.done) step = run.next();
      return step.value === null && lettersIn(clauses) >= 2;
    },
  },
});
