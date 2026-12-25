// The reader is the engine: some facts on the table, six rules to lay down as long as one fits.
import { defineDemo } from "@/scripts/learn/kit/demo";
import type { Rule } from "../../model";
import { BASES, lay } from "../../samples";
import { button, createFacts, element } from "../../view";
import { nameOf, ruleText } from "../../words";

const BASE = BASES.bread, FACTS: string[] = BASE.cases[0], RULES: Rule[] = BASE.rules;
/** The rules tried, as "2,3": those that did not fit stay out. */
const list = (laid: string) => (laid ? laid.split(",").map(Number) : []);
const fits = (rule: Rule, known: string[]) => rule.when.every((fact) => known.includes(fact)) && !known.includes(rule.then);

export default defineDemo({
  initial: { laid: "", tried: -1 },
  text: {
    it: {
      facts: "Fatti sul tavolo", rules: "Regole: tocca quella che si può usare", again: "Ricomincia",
      start: "Hai tre fatti. Cerca una regola che abbia sul tavolo tutto quello che chiede.",
      laid: "Regola {n}: c’era tutto. Sul tavolo va «{fact}».", missing: "La regola {n} non si può usare: sul tavolo manca «{fact}».", used: "La regola {n} l’hai già usata: «{fact}» è sul tavolo.",
      over: "Nessun’altra regola si può usare: hai finito, con {n} regole.",
    },
    en: {
      facts: "Facts on the table", rules: "Rules: touch one that can be used", again: "Start again",
      start: "You have three facts. Look for a rule that finds everything it asks for on the table.",
      laid: "Rule {n}: everything was there. “{fact}” goes on the table.", missing: "Rule {n} cannot be used: “{fact}” is not on the table.", used: "You have already used rule {n}: “{fact}” is on the table.",
      over: "No other rule can be used: you have finished, with {n} rules.",
    },
  },
  mount(root, { store, t, locale, signal }) {
    const facts = createFacts({ locale }), cards = element("div", "cards");
    const buttons = RULES.map((rule, i) => {
      const card = button("", () => {
        const { laid } = store.get();
        store.set(fits(rule, lay(BASE, FACTS, list(laid))) ? { laid: [...list(laid), i].join(), tried: i } : { tried: i });
      }, signal);
      card.append(element("i", "", String(i + 1)), element("span", "", ruleText(rule, locale)));
      return card;
    });
    cards.append(...buttons);
    const again = button(t("again"), () => store.set({ laid: "", tried: -1 }), signal, "plain");
    root.append(element("p", "over", t("facts")), facts.element, element("p", "over", t("rules")), cards, again);
    return () => {
      const { laid, tried } = store.get(), used = list(laid);
      facts.update(lay(BASE, FACTS, used), FACTS.length, used.length > 0 && used.at(-1) === tried);
      buttons.forEach((card, i) => card.setAttribute("aria-pressed", String(used.includes(i))));
    };
  },
  say({ store, t, locale }) {
    const { laid, tried } = store.get(), used = list(laid), known = lay(BASE, FACTS, used);
    const over = RULES.every((rule) => !fits(rule, known)) ? ` ${t("over", { n: used.length })}` : "";
    if (tried < 0) return t("start");
    const rule = RULES[tried], missing = rule.when.find((fact) => !known.includes(fact));
    if (missing) return t("missing", { n: tried + 1, fact: nameOf(missing, locale) }) + over;
    return t(used.at(-1) === tried ? "laid" : "used", { n: tried + 1, fact: nameOf(rule.then, locale) }) + over;
  },
  goals: { over: ({ laid }) => RULES.every((rule) => !fits(rule, lay(BASE, FACTS, list(laid)))) },
});
