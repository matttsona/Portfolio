// Two words never seen on one side: without the made-up messages the calculation has no answer.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { frequency } from "../../model";
import { countsOf, table } from "../../messages";
import { createRows, createVerdict, percent, times } from "../../view";

const WORDS = ["he", "won", "a", "prize"];
const side = (extra: number, key: "spam" | "good") => WORDS.reduce((product, word) => product * frequency(countsOf(word)[key], table[key], extra), table[key] / (table.spam + table.good));

export default defineDemo({
  initial: { extra: 0 },
  text: {
    it: {
      slider: "Messaggi inventati per parte", word: "parola", inSpam: "fra gli spam", inGood: "fra i buoni", good: "Buono", spam: "Spam", none: "nessuna risposta",
      sayNone: "«he» non compare in nessuno spam, «prize» in nessun buono: tutti e due i prodotti fanno 0, e 0 / 0 non ha risultato.",
      say: "«prize» fra i buoni: (0 + {extra}) / (3594 + {two}) = {prize}. Nessuno zero: la risposta c’è, spam {share}. Il peso di «prize» è × {times}.",
    },
    en: {
      slider: "Made-up messages on each side", word: "word", inSpam: "in spam", inGood: "in good ones", good: "Good", spam: "Spam", none: "no answer",
      sayNone: "“he” is in no spam message, “prize” in no good one: both products are 0, and 0 / 0 has no result.",
      say: "“prize” in good ones: (0 + {extra}) / (3594 + {two}) = {prize}. No zeros: there is an answer, spam {share}. The weight of “prize” is × {times}.",
    },
  },
  mount(root, context) {
    const { store, t } = context, rows = createRows(3), verdict = createVerdict(context, { good: t("good"), spam: t("spam"), none: t("none") });
    const slider = createSlider(context, "extra", { label: t("slider"), min: 0, max: 10, symbol: "extra" });
    root.append(verdict.element, rows.element, slider.element);
    return () => {
      const { extra } = store.get(), spam = side(extra, "spam"), good = side(extra, "good");
      verdict.update(spam + good ? spam / (spam + good) : null);
      rows.update([[t("word"), t("inSpam"), t("inGood")], ...WORDS.map((word) => [word, ...(["spam", "good"] as const).map((key) => percent(context, frequency(countsOf(word)[key], table[key], extra)))])], WORDS.length + 1, false);
      slider.update();
    };
  },
  say(context) {
    const { extra } = context.store.get(), prize = countsOf("prize"), spam = side(extra, "spam"), good = side(extra, "good");
    if (!extra) return context.t("sayNone");
    const inGood = frequency(prize.good, table.good, extra);
    return context.t("say", { extra, two: 2 * extra, prize: percent(context, inGood), share: percent(context, spam / (spam + good)), times: times(context, frequency(prize.spam, table.spam, extra) / inGood) });
  },
  goals: { answer: ({ extra }) => extra === 1 },
});
