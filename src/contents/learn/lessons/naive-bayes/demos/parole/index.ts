// A message read one word at a time: the ratio so far, times that of the word.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { countsOf, MESSAGES, ratioOf, table } from "../../messages";
import { createRows, createVerdict, percent, times } from "../../view";

export default defineDemo({
  initial: { message: MESSAGES[0] as string },
  text: {
    it: {
      which: "Messaggio", good: "Buono", spam: "Spam", none: "", start: "in partenza",
      sayStart: "Si parte da 476 spam e 3594 buoni: 476 / 3594 ≈ {ratio}.",
      up: "«{word}» è {times} volte più frequente fra gli spam. {before} × {times} ≈ {ratio}, cioè {share}.",
      down: "«{word}» è meno frequente fra gli spam: {times} volte. {before} × {times} ≈ {ratio}, cioè {share}.",
    },
    en: {
      which: "Message", good: "Good", spam: "Spam", none: "", start: "at the start",
      sayStart: "You start from 476 spam and 3594 good ones: 476 / 3594 ≈ {ratio}.",
      up: "“{word}” is {times} times as common in spam. {before} × {times} ≈ {ratio}, that is {share}.",
      down: "“{word}” is less common in spam: {times} times as much. {before} × {times} ≈ {ratio}, that is {share}.",
    },
  },
  steps: {
    *run({ message }) {
      let ratio = table.spam / table.good;
      yield { word: "", times: 1, before: ratio, ratio };
      for (const word of message.split(" ")) {
        const before = ratio, times = ratioOf(countsOf(word));
        ratio *= times;
        yield { word, times, before, ratio };
      }
    },
    interval: 2000,
  },
  mount(root, context) {
    const { store, stepper, t } = context, rows = createRows(3), verdict = createVerdict(context, { good: t("good"), spam: t("spam"), none: t("none") });
    const choice = createChoice(context, "message", { label: t("which"), options: MESSAGES.slice(0, 3).map((value) => ({ value, text: value })) });
    root.append(verdict.element, rows.element, choice.element);
    return () => {
      const { ratio } = stepper.current;
      verdict.update(ratio / (1 + ratio));
      rows.update(Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!).map(({ word, times: by, ratio }) => (word ? [word, `× ${times(context, by)}`, times(context, ratio)] : [t("start"), "", times(context, ratio)])), store.get().message.split(" ").length + 1);
      choice.update();
    };
  },
  say(context) {
    const { word, times: by, before, ratio } = context.stepper.current;
    if (!word) return context.t("sayStart", { ratio: times(context, ratio) });
    return context.t(by >= 1 ? "up" : "down", { word, times: times(context, by), before: times(context, before), ratio: times(context, ratio), share: percent(context, ratio / (1 + ratio)) });
  },
});
