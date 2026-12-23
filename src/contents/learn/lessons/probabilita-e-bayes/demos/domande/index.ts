// The same messages counted for two questions that sound alike: only the group one divides by is another.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { countsOf, GOOD, SPAM } from "../../messages";
import { createField, createSides, element, percent } from "../../view";

export default defineDemo({
  initial: { ask: "word", word: "free" },
  text: {
    it: {
      which: "Domanda", word: "Ha la parola: è spam?", spam: "È spam: ha la parola?", other: "Parola", left: "Spam: {n}, con «{word}» {k}", right: "Buoni: {n}, con «{word}» {k}",
      sayWord: "Guardi solo i {all} messaggi con «{word}»: {spam} sono spam. Il {share}.", saySpam: "Guardi solo i {all} spam: {spam} contengono «{word}». Il {share}.",
    },
    en: {
      which: "Question", word: "It has the word: is it spam?", spam: "It is spam: does it have the word?", other: "Word", left: "Spam: {n}, with “{word}” {k}", right: "Good: {n}, with “{word}” {k}",
      sayWord: "You look only at the {all} messages with “{word}”: {spam} are spam. That is {share}.", saySpam: "You look only at the {all} spam messages: {spam} contain “{word}”. That is {share}.",
    },
  },
  mount(root, context) {
    const { store, t } = context, sides = createSides(), fraction = element("p", "fraction");
    const field = createField(context, () => {
      const { ask, word } = store.get(), { spam, good } = countsOf(word);
      return [
        { count: SPAM, marked: spam, looks: ["strong", ask === "spam" ? "soft" : "dot"] },
        { count: GOOD, marked: good, looks: [ask === "word" ? "soft" : "dot", "dot"] },
      ];
    }, () => Math.max(140, Math.min(280, context.room() - 340)));
    const ask = createChoice(context, "ask", { label: t("which"), options: (["word", "spam"] as const).map((value) => ({ value, text: t(value) })) });
    const word = createChoice(context, "word", { label: t("other"), options: ["free", "call", "txt"].map((value) => ({ value, text: value })) });
    root.append(ask.element, sides.element, field.canvas, fraction, word.element);
    return () => {
      const { ask: question, word: chosen } = store.get(), { spam, good } = countsOf(chosen);
      sides.update(t("left", { n: SPAM, k: spam, word: chosen }), t("right", { n: GOOD, k: good, word: chosen }));
      field.plot.redraw();
      ask.update();
      word.update();
      const under = question === "word" ? spam + good : SPAM;
      fraction.textContent = `${spam} / ${under} = ${percent(context, spam / under)}`;
    };
  },
  say(context) {
    const { store, t } = context, { ask, word } = store.get(), { spam, good, share, ifSpam } = countsOf(word);
    return ask === "word" ? t("sayWord", { all: spam + good, spam, word, share: percent(context, share) }) : t("saySpam", { all: SPAM, spam, word, share: percent(context, ifSpam) });
  },
});
