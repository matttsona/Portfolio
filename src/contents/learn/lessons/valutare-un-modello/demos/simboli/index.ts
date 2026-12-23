// The signs of the formulas, each on the thing it stands for: the round, the penguin and the knob are the reader's.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { crossValidate, intervalOf, mean } from "../../model";
import { KNOB, rest, SEED } from "../../penguins";
import { countWrong, createAnswers, createBoard, createKnob, sexKey, words } from "../../view";

const K = 5;
/** The five rounds at each notch of the knob. */
const rounds = new Map(KNOB.map((m) => [m, [...crossValidate(rest, m, K, SEED)].map((round) => ({ ...round, errors: countWrong(round.judged, round.answers), size: round.judged.length }))]));
const least = Math.min(...rounds.get(KNOB[0])!.map(({ size }) => size));

export default defineDemo({
  initial: { m: 16, j: 1, i: 1 },
  text: {
    it: {
      ...words.it, which: "Giro j", penguin: "Pinguino i",
      say: "Giro {j}, pinguino {i}: x = {x} g, y = {y}, ŷ = {answer}. {same} Nel giro gli errori sono {errors} su n = {n}: e = {share}. La media dei k = 5 giri è CV({m}) = {cv}.",
      equal: "Sono uguali, vale 0.", different: "Sono diversi, vale 1.",
    },
    en: {
      ...words.en, which: "Round j", penguin: "Penguin i",
      say: "Round {j}, penguin {i}: x = {x} g, y = {y}, ŷ = {answer}. {same} In the round the errors are {errors} out of n = {n}: e = {share}. The mean of the k = 5 rounds is CV({m}) = {cv}.",
      equal: "They are equal, worth 0.", different: "They are different, worth 1.",
    },
  },
  mount(root, context) {
    const { store, t } = context, board = createBoard(context);
    const now = () => rounds.get(store.get().m)![store.get().j - 1];
    const strip = createAnswers(context, { items: () => now().judged, answers: () => now().answers, size: [4, 9], rows: 3, ring: () => store.get().i - 1, symbol: "y", tallest: () => 190 });
    const which = createSlider(context, "j", { label: t("which"), min: 1, max: K, symbol: "j" });
    const penguin = createSlider(context, "i", { label: t("penguin"), min: 1, max: least, symbol: "i" });
    const knob = createKnob(context);
    root.append(sexKey(context), strip.canvas, knob.element, which.element, penguin.element);
    context.more.append(board.element);
    return () => {
      const { m, j } = store.get(), all = rounds.get(m)!;
      strip.plot.redraw();
      board.update(K, all, j - 1, mean(all.map(({ error }) => error)));
      for (const control of [which, penguin, knob]) control.update();
    };
  },
  say({ store, t, locale }) {
    // (Always three decimals, as in the text: 0,170.)
    const thousandths = (value: number) => value.toFixed(3).replace(".", locale === "it" ? "," : ".");
    const { m, j, i } = store.get(), all = rounds.get(m)!, { judged, answers, errors, size, error } = all[j - 1], p = judged[i - 1], answer = answers[intervalOf(p.x, m)];
    return t("say", { j, i, x: p.x, y: p.y, answer, same: t(answer === p.y ? "equal" : "different"), errors, n: size, share: thousandths(error), m, cv: thousandths(mean(all.map(({ error }) => error))) });
  },
});
