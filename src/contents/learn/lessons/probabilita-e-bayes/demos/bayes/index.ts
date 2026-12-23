// Bayes' theorem on a thousand messages: how many are spam, how many of each kind have the word, and what is left.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { bayes, thousand } from "../../model";
import { countsOf, GOOD, SPAM } from "../../messages";
import { createField, createSides, percent } from "../../view";

export default defineDemo({
  initial: { prior: 2, word: "free" },
  text: {
    it: {
      slider: "Spam ogni 100 messaggi", which: "Parola", left: "Spam: {n}", right: "Buoni: {n}", withWord: ", con «{word}» {k}",
      start: "Prima di leggere: su 1000 messaggi {spam} sono spam e {good} buoni.",
      spam: "Fra gli spam «{word}» compare {k} volte su {all}: {spam} × {k} / {all} {=n}.",
      good: "Fra i buoni compare {k} volte su {all}: {good} × {k} / {all} {=n}.",
      end: "Hai letto «{word}»: restano {a} + {b} {=sum} messaggi. Quelli di spam sono {a} / {sum}, cioè {share}.",
    },
    en: {
      slider: "Spam in every 100 messages", which: "Word", left: "Spam: {n}", right: "Good: {n}", withWord: ", with “{word}” {k}",
      start: "Before reading: in 1000 messages {spam} are spam and {good} are good.",
      spam: "Among spam “{word}” turns up {k} times in {all}: {spam} × {k} / {all} {=n}.",
      good: "Among good ones it turns up {k} times in {all}: {good} × {k} / {all} {=n}.",
      end: "You have read “{word}”: {a} + {b} {=sum} messages are left. The spam ones are {a} / {sum}, that is {share}.",
    },
  },
  steps: {
    run({ prior, word }) {
      const { ifSpam, ifGood } = countsOf(word);
      return thousand(prior / 100, ifSpam, ifGood);
    },
    interval: 2600,
  },
  mount(root, context) {
    const { store, stepper, t } = context, sides = createSides();
    const field = createField(context, () => {
      const { part, spam, good, withSpam, withGood } = stepper.current, rest = part === "end" ? "dot" : "soft";
      return [
        { count: Math.round(spam), marked: part === "start" ? 0 : Math.round(withSpam), looks: ["strong", rest] },
        { count: Math.round(good), marked: part === "good" || part === "end" ? Math.round(withGood) : 0, looks: ["strong", rest] },
      ];
    }, () => Math.max(130, Math.min(260, context.room() - 350)));
    const slider = createSlider(context, "prior", { label: t("slider"), min: 1, max: 60, symbol: "prior" });
    const choice = createChoice(context, "word", { label: t("which"), options: ["free", "call", "txt", "you"].map((value) => ({ value, text: value })) });
    root.append(sides.element, field.canvas, slider.element, choice.element);
    return () => {
      const { part, spam, good, withSpam, withGood } = stepper.current, { word } = store.get();
      const has = (k: number) => t("withWord", { word, k });
      sides.update(t("left", { n: spam }) + (part === "start" ? "" : has(withSpam)), t("right", { n: good }) + (part === "good" || part === "end" ? has(withGood) : ""));
      field.plot.redraw();
      slider.update();
      choice.update();
    };
  },
  say(context) {
    const { store, stepper, t } = context, { word } = store.get(), counts = countsOf(word), { part, spam, good, withSpam, withGood, after } = stepper.current;
    if (part === "start") return t("start", { spam, good });
    if (part === "spam") return t("spam", { word, k: counts.spam, all: SPAM, spam, n: withSpam });
    if (part === "good") return t("good", { k: counts.good, all: GOOD, good, n: withGood });
    return t("end", { word, a: withSpam, b: withGood, sum: withSpam + withGood, share: percent(context, after) });
  },
  goals: {
    /** The least spam with which "free" is enough to say "more likely spam than not". */
    even: ({ prior, word }) => {
      const { ifSpam, ifGood } = countsOf("free"), over = (p: number) => bayes(p / 100, ifSpam, ifGood) >= 0.5;
      return word === "free" && over(prior) && !over(prior - 1);
    },
  },
});
