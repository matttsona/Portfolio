// Three islanders, each a truth-teller or a liar: the reader says who is who, the page says whose sentence does not fit.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { CASES, fits, type Island, ISLANDERS, SAYS } from "../../samples";
import { element, listOf } from "../../view";

type State = { a: string; b: string; c: string };
const islandOf = ({ a, b, c }: Readonly<State>): Island => ({ a: a === "true", b: b === "true", c: c === "true" });
const wrong = (state: Readonly<State>) => ISLANDERS.filter((who) => !fits(who, islandOf(state)));

export default defineDemo({
  initial: { a: "true", b: "true", c: "true" } as State,
  text: {
    it: {
      a: "A dice: «B e C mentono tutti e due.»", b: "B dice: «A mente.»", c: "C dice: «Almeno uno fra A e B mente.»", true: "Dice il vero", false: "Mente",
      yes: "La frase è vera", no: "La frase è falsa", fits: "torna", clash: "non torna",
      one: "La frase di {who} non torna. Questo è 1 caso su {all}.", many: "Le frasi di {who} non tornano. Questo è 1 caso su {all}.", all: "Tornano tutte e tre le frasi. È uno degli {all} casi possibili.", and: "e",
    },
    en: {
      a: "A says: “B and C are both lying.”", b: "B says: “A is lying.”", c: "C says: “At least one of A and B is lying.”", true: "Tells the truth", false: "Lies",
      yes: "The sentence is true", no: "The sentence is false", fits: "it fits", clash: "it does not fit",
      one: "The sentence of {who} does not fit. This is 1 case out of {all}.", many: "The sentences of {who} do not fit. This is 1 case out of {all}.", all: "All three sentences fit. It is one of the {all} possible cases.", and: "and",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    const people = ISLANDERS.map((who) => {
      const choice = createChoice(context, who, { label: t(who), options: [{ value: "true", text: t("true") }, { value: "false", text: t("false") }] });
      const row = element("div", "islander"), verdict = element("p", "verdict");
      row.append(choice.element, verdict);
      root.append(row);
      return { who, choice, row, verdict };
    });
    return () => {
      const island = islandOf(store.get());
      for (const { who, choice, row, verdict } of people) {
        const right = fits(who, island);
        choice.update();
        verdict.textContent = `${t(SAYS[who](island) ? "yes" : "no")}: ${t(right ? "fits" : "clash")}`;
        row.toggleAttribute("data-clash", !right);
      }
    };
  },
  say({ store, t }) {
    const off = wrong(store.get()).map((who) => who.toUpperCase());
    return off.length ? t(off.length > 1 ? "many" : "one", { who: listOf(off, t("and")), all: CASES.length }) : t("all", { all: CASES.length });
  },
  goals: { fits: (state) => !wrong(state).length },
});
