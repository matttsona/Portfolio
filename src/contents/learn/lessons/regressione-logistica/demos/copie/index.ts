// The same word written more than once in the vocabulary: Naive Bayes counts it each time, the weights share it.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createBars, element, figures } from "../../view";

/** "call", in the 4070 messages: with it, without it; spam, good. */
export const CALL = { spam: 190, good: 137, spamNot: 286, goodNot: 3457 };
const ratio = (copies: number) => {
  const spam = CALL.spam + CALL.spamNot, good = CALL.good + CALL.goodNot;
  return (spam / good) * (CALL.spam / spam / (CALL.good / good)) ** copies;
};
export const naive = (copies: number) => ratio(copies) / (1 + ratio(copies));
/** With one word only the best weights are known without a descent: they give back the two shares as counted. */
export const START = Math.log(CALL.spamNot / CALL.goodNot), WEIGHT = Math.log(CALL.spam / CALL.good) - START;

export default defineDemo({
  initial: { copies: 1 },
  text: {
    it: { copies: "Quante volte «call» è nel vocabolario", real: "Contando i messaggi", logistic: "Regressione logistica", naive: "Naive Bayes", weights: "Peso di ogni copia: {each}", sum: "Peso di tutte insieme: {all}", one: "Con una copia", more: "Con {n} copie", say: "Messaggi con «call»: 190 spam su 327. {n} Naive Bayes dice {naive}%, la regressione logistica sempre {real}%." },
    en: { copies: "How many times “call” is in the vocabulary", real: "Counting the messages", logistic: "Logistic regression", naive: "Naive Bayes", weights: "Weight of each copy: {each}", sum: "Weight of all together: {all}", one: "With one copy", more: "With {n} copies", say: "Messages with “call”: 190 spam out of 327. {n} Naive Bayes says {naive}%, logistic regression always {real}%." },
  },
  mount(root, context) {
    const { store, t, number } = context, bars = createBars(context, [{ name: t("real") }, { name: t("logistic"), strong: true }, { name: t("naive"), strong: true }]), line = element("p", "figures");
    const slider = createSlider(context, "copies", { label: t("copies"), min: 1, max: 5 });
    root.append(bars.element, line, slider.element);
    return () => {
      const { copies } = store.get(), real = CALL.spam / (CALL.spam + CALL.good);
      bars.update([real, real, naive(copies)]);
      figures([t("weights", { each: number(WEIGHT / copies, 2) }), t("sum", { all: number(WEIGHT, 2) })], line);
      slider.update();
    };
  },
  say({ store, t, number }) {
    const { copies } = store.get();
    return t("say", { n: copies === 1 ? t("one") : t("more", { n: copies }), naive: number(100 * naive(copies), 1), real: number((100 * CALL.spam) / (CALL.spam + CALL.good), 1) });
  },
  goals: { sure: ({ copies }) => naive(copies) > 0.99 },
});
