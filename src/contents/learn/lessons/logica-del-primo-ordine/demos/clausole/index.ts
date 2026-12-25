// From a formula to its clauses, one change at a time: the formula before stays above, the new one is below it.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { type Stage, toClauses, write } from "../../formula";
import { type FormulaName, FORMULAS } from "../../samples";
import { element, nameIn } from "../../view";

const NAMES = Object.keys(FORMULAS) as FormulaName[];

export default defineDemo({
  initial: { formula: "square" },
  text: {
    it: {
      formula: "La frase", square: "Ogni quadrato…", none: "Nessuna piena", if: "Se tutte…", stages: "La formula, dopo ogni passo",
      square_words: "«Ogni quadrato ha un cerchio alla sua destra.»", none_words: "«Non c’è nessuna figura piena.»", if_words: "«Se tutte le figure sono piene, c’è un cerchio.»",
      start: "Da qui si parte.", arrows: "Via la freccia: «se P, allora Q» vale quanto «non P, o Q».", inwards: "Il ¬ va dentro, fino al predicato. Per strada ∀ diventa ∃, e ∃ diventa ∀.",
      apart: "Due segni usano la stessa lettera x, ma parlano di cose diverse: la seconda diventa y.",
      named_constant: "Ciò che esiste riceve un nome nuovo: k per la prima cosa, m per la seconda.", named_function: "Il cerchio che esiste dipende dal quadrato x: il suo nome è f(x), «il cerchio di x».",
      open: "Resta solo «per ogni», e si sottintende.", split_one: "È già una clausola: abbiamo finito.", split_many: "La ∨ entra nella parentesi. Le due parti unite da ∧ sono {n} clausole.",
    },
    en: {
      formula: "The sentence", square: "Every square…", none: "None filled", if: "If all…", stages: "The formula, after each step",
      square_words: "“Every square has a circle to its right.”", none_words: "“There is no filled figure.”", if_words: "“If all the figures are filled, there is a circle.”",
      start: "This is where we start.", arrows: "The arrow goes: “if P, then Q” amounts to “not P, or Q”.", inwards: "The ¬ goes in, as far as the predicate. On the way ∀ becomes ∃, and ∃ becomes ∀.",
      apart: "Two signs use the same letter x, but speak of different things: the second becomes y.",
      named_constant: "What exists is given a new name: k for the first thing, m for the second.", named_function: "The circle that exists depends on the square x: its name is f(x), “the circle of x”.",
      open: "Only “for all” is left, and it goes without saying.", split_one: "It is a clause already: we are done.", split_many: "The ∨ goes inside the bracket. The two parts joined by ∧ are {n} clauses.",
    },
  },
  steps: {
    run: ({ formula }) => toClauses(FORMULAS[formula as FormulaName]),
    inputs: ["formula"],
    interval: 2600,
  },
  mount(root, context) {
    const { store, stepper, t, locale } = context;
    const choice = createChoice(context, "formula", { label: t("formula"), options: NAMES.map((value) => ({ value, text: t(value) })) });
    const words = element("p", "rule"), list = element("ol", "stages");
    list.setAttribute("aria-label", t("stages"));
    root.append(choice.element, words, list);
    return () => {
      choice.update();
      words.textContent = t(`${store.get().formula as FormulaName}_words`);
      list.replaceChildren(...Array.from({ length: stepper.index + 1 }, (_, i) => {
        const { lines } = stepper.at(i) as Stage, item = element("li");
        item.toggleAttribute("data-now", i === stepper.index);
        item.append(...lines.map((line) => element("code", lines.length > 1 ? "one" : "", write(line, nameIn(locale)))));
        return item;
      }));
    };
  },
  say({ store, stepper, t }) {
    const { change, lines } = stepper.current as Stage;
    if (change === "named") return t(store.get().formula === "square" ? "named_function" : "named_constant");
    return change === "split" ? t(lines.length > 1 ? "split_many" : "split_one", { n: lines.length }) : t(change);
  },
});
