// The reader's own message, through the filter: what it answers and who pushed most.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { probability, score, scorer, wordsOf } from "../../model";
import { countsOf, table } from "../../messages";
import { createPushes, createVerdict, element, percent } from "../../view";

const total = scorer(table, 1);

export default defineDemo({
  initial: { message: "Win a free phone! Call now" },
  text: {
    it: { write: "Il tuo messaggio, in inglese", good: "Buono", spam: "Spam", none: "", absent: "«{word}» manca", there: "«{word}»", say: "Probabilità di spam: {share}. Parole nel vocabolario: {known}.", unknown: "Il filtro non conosce: {words}.", nobody: "nessuna" },
    en: { write: "Your message, in English", good: "Good", spam: "Spam", none: "", absent: "“{word}” missing", there: "“{word}”", say: "Probability of spam: {share}. Words in the vocabulary: {known}.", unknown: "The filter does not know: {words}.", nobody: "none" },
  },
  mount(root, context) {
    const { store, t, signal } = context, verdict = createVerdict(context, { good: t("good"), spam: t("spam"), none: t("none") }), pushes = createPushes(context);
    const label = element("label", "write", t("write")), input = document.createElement("input");
    Object.assign(input, { type: "text", maxLength: 160, autocomplete: "off", spellcheck: false, lang: "en" });
    input.addEventListener("input", () => store.set({ message: input.value }), { signal });
    label.append(input);
    root.append(label, verdict.element, pushes.element);
    return () => {
      const { message } = store.get(), words = new Set(wordsOf(message));
      if (input.value !== message) input.value = message;
      verdict.update(probability(total(words)));
      const strongest = [...score(words, table, 1)].sort((a, b) => Math.abs(b.push) - Math.abs(a.push)).slice(0, 6);
      pushes.update(strongest.map(({ word, there, push }) => ({ name: t(there ? "there" : "absent", { word }), push })));
    };
  },
  say(context) {
    const words = wordsOf(context.store.get().message), known = words.filter((word) => countsOf(word)), unknown = words.filter((word) => !countsOf(word)), { t } = context;
    return [t("say", { share: percent(context, probability(total(words))), known: known.join(", ") || t("nobody") }), unknown.length ? t("unknown", { words: unknown.join(", ") }) : ""].filter(Boolean).join(" ");
  },
  goals: {
    sneak: ({ message }) => {
      const words = wordsOf(message);
      return words.includes("win") && words.includes("free") && total(words) < 0;
    },
  },
});
