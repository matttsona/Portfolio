// The code's own demo: the three numbers of the reader, and what comes out.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { bayes, ifGood, ifSpam, prior } from "../../model";
import { createBars, percent } from "../../view";

export default defineDemo({
  initial: { prior, ifSpam, ifGood },
  text: {
    it: { before: "Prima", spam: "La parola fra gli spam", good: "La parola fra i buoni", after: "Dopo", say: "{a} / ({a} + {b}): la probabilità passa da {before} a {after}." },
    en: { before: "Before", spam: "The word among spam", good: "The word among good ones", after: "After", say: "{a} / ({a} + {b}): the probability goes from {before} to {after}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const bars = createBars(context, [{ name: t("before"), symbol: "prior" }, { name: t("spam"), symbol: "likely" }, { name: t("good"), symbol: "other" }, { name: t("after"), strong: true, symbol: "after" }]);
    root.append(bars.element);
    return () => {
      const { prior, ifSpam, ifGood } = store.get();
      bars.update([prior, ifSpam, ifGood, bayes(prior, ifSpam, ifGood)]);
    };
  },
  say(context) {
    const { prior, ifSpam, ifGood } = context.store.get(), { number } = context;
    return context.t("say", { a: number(prior * ifSpam, 5), b: number((1 - prior) * ifGood, 5), before: percent(context, prior), after: percent(context, bayes(prior, ifSpam, ifGood)) });
  },
  goals: {
    /** The word is as common in both groups: reading it teaches nothing. */
    still: ({ ifSpam, ifGood }) => ifSpam > 0 && ifSpam === ifGood,
  },
});
