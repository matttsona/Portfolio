// The reader's message and the five nearest among those kept, with two ways to say how far.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { around, read, WORDS, type Far } from "../../messages";
import { element } from "../../view";

const K = 5;

export default defineDemo({
  initial: { message: "Win a free phone! Call now", far: "count" },
  text: {
    it: { write: "Il tuo messaggio, in inglese", far: "Distanza", count: "Parole diverse", share: "Quota non in comune", spam: "spam", good: "buono", empty: "(nessuna parola del vocabolario)", known: "Parole nel vocabolario: {words}.", nobody: "nessuna", say: "Fra i 5 più vicini gli spam sono {n}. Risposta: {answer}." },
    en: { write: "Your message, in English", far: "Distance", count: "Different words", share: "Share not in common", spam: "spam", good: "good", empty: "(no word of the vocabulary)", known: "Words in the vocabulary: {words}.", nobody: "none", say: "Among the 5 nearest, {n} are spam. Answer: {answer}." },
  },
  mount(root, context) {
    const { store, t, number, signal } = context;
    const label = element("label", "write", t("write")), input = document.createElement("input"), list = element("ol", "near");
    Object.assign(input, { type: "text", maxLength: 160, autocomplete: "off", spellcheck: false, lang: "en" });
    input.addEventListener("input", () => store.set({ message: input.value }), { signal });
    label.append(input);
    const far = createChoice(context, "far", { label: t("far"), options: (["count", "share"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(label, far.element, list);
    return () => {
      const { message, far: way } = store.get();
      if (input.value !== message) input.value = message;
      far.update();
      list.replaceChildren(...around(message, way as Far, K).map(({ spam, words, far }) => {
        const row = element("li"), names = element("span", "", words.map((i) => WORDS[i]).join(" ") || t("empty"));
        if (words.length) names.lang = "en";
        row.append(element("b", "", t(spam ? "spam" : "good")), names, element("i", "", number(far, 2)));
        return row;
      }));
    };
  },
  say({ store, t }) {
    const { message, far } = store.get(), n = around(message, far as Far, K).filter(({ spam }) => spam).length, words = read(message).map((i) => WORDS[i]).join(", ");
    return `${t("known", { words: words || t("nobody") })} ${t("say", { n, answer: t(2 * n > K ? "spam" : "good") })}`;
  },
  goals: { caught: ({ message, far }) => read(message).length > 0 && 2 * around(message, far as Far, K).filter(({ spam }) => spam).length > K },
});
