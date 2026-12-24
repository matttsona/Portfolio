// The final test, on messages that neither the filter nor its corrections have seen: what each version promises, and does.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { drawer, DRAWERS, test, VERSIONS, type Version } from "../../filter";
import { errors } from "../../model";
import { createPair, element, pairWords } from "../../view";

export default defineDemo({
  initial: { version: "raw" },
  text: {
    it: { ...pairWords.it, which: "Probabilità", raw: "Del filtro", platt: "Con Platt", stairs: "Con i gradini", between: "{from}–{to}% sicuro", over: "Oltre 99%", say: "1695 messaggi mai visti. Errori promessi {promised}, errori fatti {made}." },
    en: { ...pairWords.en, which: "Probabilities", raw: "The filter’s", platt: "With Platt", stairs: "With the steps", between: "{from}–{to}% sure", over: "Over 99%", say: "1695 messages never seen before. Errors promised {promised}, errors made {made}." },
  },
  mount(root, context) {
    const { store, t } = context, box = element("div", "pairs");
    const pairs = DRAWERS.map(([from, to], d) => createPair(context, { promised: t("promised"), made: t("made") }, d === DRAWERS.length - 1 ? t("over") : t("between", { from: 100 * from, to: 100 * to })));
    const which = createChoice(context, "version", { label: t("which"), options: (["raw", "platt", "stairs"] as const).map((value) => ({ value, text: t(value) })) });
    // (The band to look at first is the last.)
    box.append(...pairs.map(({ element }) => element).reverse());
    root.append(which.element, box);
    return () => {
      const rule = VERSIONS[store.get().version as Version];
      which.update();
      pairs.forEach((pair, d) => pair.update(errors(drawer(test, rule, d), rule)));
    };
  },
  say({ store, t, number }) {
    const { promised, made } = errors(test, VERSIONS[store.get().version as Version]);
    return t("say", { promised: number(promised, 1), made });
  },
});
