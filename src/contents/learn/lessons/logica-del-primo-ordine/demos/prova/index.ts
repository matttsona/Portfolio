// The reader is the prover: two clauses chosen, and the one that comes from them, until the empty clause.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { writeClause, writeTerm } from "../../formula";
import { filled } from "../../model";
import { clash, given, played, type Problem, PROBLEMS } from "../../samples";
import { button, element, nameIn, whole } from "../../view";

type Name = "socrates" | "filled";
interface State {
  problem: string;
  /** For each argument the pairs that gave a new clause, so that going from one to the other loses nothing. */
  socrates: string;
  filled: string;
  /** The first of the next pair, and the last pair that gave nothing: with the argument they belong to before them. */
  held: string;
  missed: string;
}
const isOver = (problem: string, pairs: string) => !played(problem as Problem, pairs).at(-1)!.clause.length;
/** What is on screen: the argument, its lines, what is held in it. */
function viewed({ held, missed, ...state }: Readonly<State>) {
  const problem = state.problem as Name, pairs = state[problem], own = (text: string) => (text.startsWith(`${problem} `) ? text.slice(problem.length + 1) : "");
  return { problem, pairs, lines: played(problem, pairs), held: own(held) ? Number(own(held)) : -1, missed: own(missed) };
}

export default defineDemo({
  initial: { problem: "socrates", socrates: "", filled: "", held: "", missed: "" } as State,
  text: {
    it: {
      problem: "Il ragionamento", socrates: "Socrate", filled: "La figura piena", clauses: "Le clausole", premise: "premessa", denied: "conclusione negata", from: "da {a} e {b}", back: "Annulla l’ultima", empty: "clausola vuota",
      start: "Tocca due clausole che si contraddicono in un punto.", held: "Hai preso la {a}. Con quale la provi?",
      none: "La {a} e la {b} non hanno un predicato che compaia in una con ¬ e nell’altra senza, e che combaci.", old: "Dalla {a} e dalla {b} esce una clausola che c’è già: la {n}.",
      made: "{left} e {right} combaciano{known}. Tolti quei due, resta la {n}.", with: " con {known}", plain: "",
      over: "Tolti {left} e {right} non resta niente: è la clausola vuota. Hai finito in {n} passi: la conclusione segue.",
    },
    en: {
      problem: "The argument", socrates: "Socrates", filled: "The filled figure", clauses: "The clauses", premise: "premise", denied: "negated conclusion", from: "from {a} and {b}", back: "Undo the last one", empty: "empty clause",
      start: "Touch two clauses that contradict each other at one point.", held: "You are holding {a}. Which one do you try it with?",
      none: "{a} and {b} have no predicate that appears in one with ¬ and in the other without, and that matches.", old: "From {a} and {b} comes a clause that is there already: {n}.",
      made: "{left} and {right} match{known}. With those two removed, {n} is left.", with: " with {known}", plain: "",
      over: "With {left} and {right} removed nothing is left: it is the empty clause. You finished in {n} steps: the conclusion follows.",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context;
    const problem = createChoice(context, "problem", { label: t("problem"), options: (["socrates", "filled"] as const).map((value) => ({ value, text: t(value) })) });
    const list = element("ol", "clauses pick"), back = button(context, "another", () => {
      const { problem, pairs } = viewed(store.get());
      store.set({ [problem]: pairs.split(" ").slice(0, -1).join(" "), held: "", missed: "" });
    });
    list.setAttribute("aria-label", t("clauses"));
    back.textContent = t("back");
    root.append(problem.element, list, back);
    const press = (line: number) => {
      const { problem, pairs, lines, held } = viewed(store.get());
      if (isOver(problem, pairs)) return;
      if (held < 0 || held === line) return store.set({ held: held < 0 ? `${problem} ${line}` : "", missed: "" });
      const made = given(lines, held, line), pair = `${held}-${line}`;
      return store.set(made && made.old < 0 ? { [problem]: `${pairs} ${pair}`.trim(), held: "", missed: "" } : { held: "", missed: `${problem} ${pair}` });
    };
    let rows: HTMLButtonElement[] = [];
    return () => {
      const { problem: which, pairs, lines, held } = viewed(store.get()), start = PROBLEMS[which].length, over = isOver(which, pairs);
      problem.update();
      // (The buttons stay the same ones while the list grows: the focus stays where it is.)
      while (rows.length > lines.length) rows.pop()!.parentElement!.remove();
      while (rows.length < lines.length) {
        const line = rows.length, el = button(context, "line", () => void press(line)), item = element("li");
        item.append(el);
        list.append(item);
        rows = [...rows, el];
      }
      rows.forEach((el, i) => {
        const { clause, from: [a, b] } = lines[i];
        el.replaceChildren(element("b", "", `${i + 1}`), element("code", "", whole(writeClause(clause, nameIn(locale)))), element("span", i < start ? "origin given" : "origin", i < start - 1 ? t("premise") : i < start ? t("denied") : t("from", { a: a + 1, b: b + 1 })));
        if (!clause.length) el.setAttribute("aria-label", `${i + 1}: ${t("empty")}`);
        else el.removeAttribute("aria-label");
        el.setAttribute("aria-pressed", String(i === held));
        el.setAttribute("aria-disabled", String(over));
        el.toggleAttribute("data-new", i >= start && i === lines.length - 1);
      });
      back.setAttribute("aria-disabled", String(!pairs));
    };
  },
  say({ store, t, locale }) {
    const { problem, lines, held, missed } = viewed(store.get()), say = nameIn(locale);
    if (missed) {
      const [a, b] = missed.split("-").map(Number), made = given(lines, a, b);
      return made ? t("old", { a: a + 1, b: b + 1, n: made.old + 1 }) : t("none", { a: a + 1, b: b + 1 });
    }
    if (held >= 0) return t("held", { a: held + 1 });
    const { clause, from } = lines.at(-1)!;
    if (!from.length) return t("start");
    const { left, right, known } = clash(lines[from[0]].clause, lines[from[1]].clause, clause)!;
    const said = Object.keys(known).map((name) => `${name} = ${writeTerm(filled(name, known), say)}`).join(", ");
    const values = { left: writeClause([left], say), right: writeClause([right], say), known: said ? t("with", { known: said }) : t("plain") };
    return clause.length ? t("made", { ...values, n: lines.length }) : t("over", { ...values, n: lines.length - PROBLEMS[problem].length });
  },
  goals: { empty: ({ filled }) => isOver("filled", filled) },
});
