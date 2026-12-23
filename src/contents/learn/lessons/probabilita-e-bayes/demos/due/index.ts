// Two words, one after the other: the answer of the first is where the second starts from. And the messages counted.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { chain } from "../../model";
import { ALL, countsOf, SPAM, together } from "../../messages";
import { createBars, element, percent } from "../../view";

export default defineDemo({
  initial: { order: "free call" },
  text: {
    it: {
      which: "In che ordine", first: "«free», poi «call»", second: "«call», poi «free»", start: "Prima di leggere", after: "Letto «{word}»", counted: "Contando i messaggi veri con tutte e due le parole: {spam} spam su {all}, cioè {share}.",
      sayStart: "Si parte da quello che si sa prima di leggere: {p}.", say: "Si parte da {before}. Dopo «{word}» si arriva a {p}.",
    },
    en: {
      which: "In which order", first: "“free”, then “call”", second: "“call”, then “free”", start: "Before reading", after: "Read “{word}”", counted: "Counting the real messages with both words: {spam} spam out of {all}, {share}.",
      sayStart: "You start from what you know before reading: {p}.", say: "You start from {before}. After “{word}” you get to {p}.",
    },
  },
  steps: { run: ({ order }) => chain(SPAM / ALL, order.split(" ").map(countsOf)), interval: 1800 },
  mount(root, context) {
    const { store, stepper, t } = context, bars = createBars(context, [{ name: "" }, { name: "" }, { name: "", strong: true }]), counted = element("p", "figures");
    const choice = createChoice(context, "order", { label: t("which"), options: [{ value: "free call", text: t("first") }, { value: "call free", text: t("second") }] });
    root.append(bars.element, counted, choice.element);
    return () => {
      const words = store.get().order.split(" "), all = together.spam + together.good;
      bars.update([0, 1, 2].map((i) => (i <= stepper.index ? stepper.at(i)!.p : null)), [t("start"), ...words.map((word) => t("after", { word }))]);
      counted.textContent = t("counted", { spam: together.spam, all, share: percent(context, together.spam / all) });
      counted.style.visibility = stepper.index === 2 ? "" : "hidden";
      choice.update();
    };
  },
  say(context) {
    const { word, before, p } = context.stepper.current;
    return word ? context.t("say", { word, before: percent(context, before), p: percent(context, p) }) : context.t("sayStart", { p: percent(context, p) });
  },
});
