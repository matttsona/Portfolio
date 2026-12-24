// Six words of the messages: how uncertain you are about "spam or not" with the word, and without it.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { BEFORE, clue, type Word, WORDS } from "../../samples";
import { createColumns, tall } from "../../view";

export default defineDemo({
  initial: { word: "you" },
  text: {
    it: { word: "Parola", x: "messaggi, %", y: "incertezza, bit", say: "«{word}» è in {spam} spam e {good} messaggi buoni. Con la parola restano {with} bit, senza {without}. In media ne toglie {told}." },
    en: { word: "Word", x: "messages, %", y: "uncertainty, bits", say: "“{word}” is in {spam} spam and {good} good messages. With the word {with} bits are left, without it {without}. On average it removes {told}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createColumns(context, {
      now() {
        const { share, withIt, without } = clue(store.get().word as Word);
        return [{ wide: share, high: withIt, level: 0.5 }, { wide: 1 - share, high: without, level: 0.0625 }];
      },
      x: t("x"), y: () => ({ min: 0, max: 1.1, step: 0.5, label: t("y") }), height: () => tall(context, 330),
      over: (plot) => plot.line([{ x: 0, y: BEFORE }, { x: 100, y: BEFORE }], { dashed: true }),
    });
    const choice = createChoice(context, "word", { label: t("word"), options: WORDS.map((value) => ({ value, text: value })) });
    choice.element.classList.add("words");
    root.append(choice.element, canvas);
    return () => {
      choice.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { word } = store.get(), { spam, good, withIt, without, told } = clue(word as Word);
    return t("say", { word, spam, good, with: number(withIt, 3), without: number(without, 3), told: number(told, 4) });
  },
  goals: { most: ({ word }) => WORDS.every((other) => clue(other).told <= clue(word as Word).told) },
});
