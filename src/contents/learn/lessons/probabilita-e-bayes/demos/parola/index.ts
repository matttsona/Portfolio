// All the real messages, and a word: who has it, and how many of those are spam.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { ALL, countsOf, GOOD, SPAM, WORDS } from "../../messages";
import { createField, createSides, percent } from "../../view";

export default defineDemo({
  initial: { word: "none" },
  text: {
    it: {
      which: "Il messaggio contiene", none: "non lo so", spam: "Spam: {n}", good: "Buoni: {n}", sayNone: "Senza leggere niente: {spam} spam su {all} messaggi, il {share}.",
      say: "Con «{word}» ci sono {all} messaggi: {spam} spam e {good} buoni. Gli spam sono {spam} su {all}, il {share}.",
    },
    en: {
      which: "The message contains", none: "not known", spam: "Spam: {n}", good: "Good: {n}", sayNone: "Without reading anything: {spam} spam out of {all} messages, {share}.",
      say: "“{word}” is in {all} messages: {spam} spam and {good} good ones. Spam is {spam} out of {all}, {share}.",
    },
  },
  mount(root, context) {
    const { store, t } = context, sides = createSides();
    const now = () => (store.get().word === "none" ? null : countsOf(store.get().word));
    const field = createField(context, () => {
      const word = now();
      return [[SPAM, word?.spam], [GOOD, word?.good]].map(([count, marked = 0]) => ({ count: count!, marked, looks: ["strong", word ? "dot" : "soft"] }));
    }, () => Math.max(150, Math.min(300, context.room() - 260)));
    const choice = createChoice(context, "word", { label: t("which"), options: [{ value: "none", text: t("none") }, ...WORDS.map((word) => ({ value: word, text: word }))] });
    root.append(sides.element, field.canvas, choice.element);
    return () => {
      const word = now();
      sides.update(t("spam", { n: word?.spam ?? SPAM }), t("good", { n: word?.good ?? GOOD }));
      field.plot.redraw();
      choice.update();
    };
  },
  say(context) {
    const { store, t } = context, { word } = store.get();
    if (word === "none") return t("sayNone", { spam: SPAM, all: ALL, share: percent(context, SPAM / ALL) });
    const { spam, good, share } = countsOf(word);
    return t("say", { word, spam, good, all: spam + good, share: percent(context, share) });
  },
  goals: {
    // (Nearer than three points to what was known before.)
    idle: ({ word }) => word !== "none" && Math.abs(countsOf(word).share - SPAM / ALL) < 0.03,
  },
});
