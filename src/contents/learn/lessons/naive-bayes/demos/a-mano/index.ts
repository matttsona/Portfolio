// A message put together word by word: each word multiplies the ratio between spam and good ones.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { countsOf, ratioOf, table } from "../../messages";
import { createVerdict, createWords, percent, times } from "../../view";

const WORDS = ["free", "win", "call", "now", "you", "me", "home", "ok"];
const listOf = (on: string) => on.split(" ").filter(Boolean);
const ratio = (on: string) => listOf(on).reduce((product, word) => product * ratioOf(countsOf(word)), table.spam / table.good);

export default defineDemo({
  initial: { on: "" },
  text: {
    it: { words: "Parole del messaggio", good: "Buono", spam: "Spam", none: "", start: "Nessuna parola: {ratio} spam per ogni messaggio buono, cioè {share}.", say: "{sum} = {ratio}: tanti spam per ogni messaggio buono. La probabilità di spam è {share}." },
    en: { words: "Words of the message", good: "Good", spam: "Spam", none: "", start: "No words: {ratio} spam for every good message, that is {share}.", say: "{sum} = {ratio}: that many spam for every good message. The probability of spam is {share}." },
  },
  mount(root, context) {
    const { store, t, signal } = context, verdict = createVerdict(context, { good: t("good"), spam: t("spam"), none: t("none") });
    const words = createWords(signal, t("words"), WORDS.map((word) => ({ word, note: `× ${times(context, ratioOf(countsOf(word)))}` })), (word) => {
      const on = listOf(store.get().on);
      store.set({ on: (on.includes(word) ? on.filter((other) => other !== word) : [...on, word]).join(" ") });
    });
    root.append(verdict.element, words.element);
    return () => {
      const { on } = store.get(), r = ratio(on);
      verdict.update(r / (1 + r));
      words.update(listOf(on));
    };
  },
  say(context) {
    const { store, t } = context, { on } = store.get(), r = ratio(on), share = percent(context, r / (1 + r));
    if (!on) return t("start", { ratio: times(context, r), share });
    return t("say", { sum: [table.spam / table.good, ...listOf(on).map((word) => ratioOf(countsOf(word)))].map((value) => times(context, value)).join(" × "), ratio: times(context, r), share });
  },
  goals: { back: ({ on }) => listOf(on).includes("free") && ratio(on) < 1 },
});
