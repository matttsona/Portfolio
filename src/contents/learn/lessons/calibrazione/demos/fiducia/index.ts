// The messages by how sure the filter is of its answer: how many errors it promises there, and how many it makes.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { correct, drawer, DRAWERS, VERSIONS } from "../../filter";
import { errors } from "../../model";
import { createPair, pairWords } from "../../view";

const all = DRAWERS.map((_, d) => drawer(correct, VERSIONS.raw, d));

export default defineDemo({
  initial: { d: "0" },
  text: {
    it: { ...pairWords.it, which: "Quanto si dice sicuro", between: "{from}–{to}%", over: "Oltre 99%", say: "{n} messaggi. Il filtro promette {promised} errori, e ne fa {made}." },
    en: { ...pairWords.en, which: "How sure it says it is", between: "{from}–{to}%", over: "Over 99%", say: "{n} messages. The filter promises {promised} errors, and makes {made}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const pair = createPair(context, { promised: t("promised"), made: t("made") });
    const which = createChoice(context, "d", { label: t("which"), options: DRAWERS.map(([from, to], d) => ({ value: String(d), text: d === DRAWERS.length - 1 ? t("over") : t("between", { from: 100 * from, to: 100 * to }) })) });
    root.append(which.element, pair.element);
    return () => {
      which.update();
      pair.update(errors(all[Number(store.get().d)], VERSIONS.raw));
    };
  },
  say({ store, t, number }) {
    const rows = all[Number(store.get().d)], { promised, made } = errors(rows, VERSIONS.raw);
    return t("say", { n: rows.length, promised: number(promised, 1), made });
  },
  goals: { cautious: ({ d }) => d === "0" },
});
