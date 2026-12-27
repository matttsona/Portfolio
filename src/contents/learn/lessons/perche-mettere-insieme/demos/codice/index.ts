// The code's own demo: any few answers, with a weight each, and the two parts of the error.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { answers, parts, truth, weights } from "../../model";
import { createAnswers } from "../../view";

interface State {
  answers: number[];
  weights: number[];
  truth: number;
}
const partsOf = ({ answers, weights, truth }: Readonly<State>) => parts(answers, weights, truth);

export default defineDemo({
  initial: { answers, weights, truth } as State,
  accepts: ({ answers, weights }) => answers.length === weights.length && weights.some((weight) => weight > 0),
  text: {
    it: { row: "n. {n}, × {weight}", average: "media", axis: "risposte", truth: "verità {truth}", say: "Media pesata {average}. Errori al quadrato, in media: {alone}. Disaccordo: {apart}. Errore della media: {alone} − {apart} {=error}." },
    en: { row: "no. {n}, × {weight}", average: "average", axis: "answers", truth: "truth {truth}", say: "Weighted average {average}. Squared errors, on average: {alone}. Disagreement: {apart}. Error of the average: {alone} − {apart} {=error}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createAnswers(context, {
      rows: () => store.get().answers.map((value, i) => ({ name: t("row", { n: i + 1, weight: store.get().weights[i] }), value })), average: () => ({ name: t("average"), value: partsOf(store.get()).average }), truth: () => store.get().truth,
      axis: () => {
        const { answers, truth } = store.get(), all = [...answers, truth], room = Math.max(2, (Math.max(...all) - Math.min(...all)) / 6);
        return { min: Math.floor(Math.min(...all) - room), max: Math.ceil(Math.max(...all) + room), label: t("axis"), truth: t("truth", { truth }) };
      },
    });
    root.append(canvas);
    return () => plot.redraw();
  },
  say: ({ store, t }) => t("say", { ...partsOf(store.get()) }),
  goals: {
    // (The error of one model alone, whichever it is: the others count for nothing.)
    single: ({ weights }) => weights.length > 1 && weights.filter((weight) => weight > 0).length === 1,
  },
});
