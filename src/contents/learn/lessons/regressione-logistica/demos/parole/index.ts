// The descent with a weight for each of the 300 words: the errors on the messages learnt from and on those set aside.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { learnWords, totalOf, type Message } from "../../model";
import { WORDS, wordsAside, wordsLearnt } from "../../messages";
import { element, figures } from "../../view";

const STEPS = 400, EVERY = 5, RATE = 4, SHOWN = ["txt", "call", "free", "you", "he"];
const errors = (messages: readonly Message[], w: Float64Array, b: number) => messages.filter((message) => totalOf(message, w, b) >= 0 !== (message.y === 1)).length;
interface Step {
  step: number;
  learnt: number;
  aside: number;
  weights: number[];
}
/** (Kept for both languages: it takes a moment.) */
let known: Step[] | undefined;
export const course = () => (known ??= Array.from(learnWords(wordsLearnt, WORDS.length, RATE, STEPS, EVERY), ({ step, w, b }) => ({ step, learnt: errors(wordsLearnt, w, b), aside: errors(wordsAside, w, b), weights: SHOWN.map((word) => w[WORDS.indexOf(word)]) })));

export default defineDemo({
  initial: {},
  text: {
    it: { x: "passi", y: "errori, %", learnt: "su cui impara", aside: "tenuti da parte", word: "«{word}» {weight}", say: "Passo {step}: {learnt} errori sui 4070 messaggi su cui impara, {aside} sui 1017 tenuti da parte.", start: "Tutti i pesi sono 0, e la risposta è 50% per ogni messaggio: contata come spam, sbaglia tutti i buoni." },
    en: { x: "steps", y: "errors, %", learnt: "learnt from", aside: "set aside", word: "“{word}” {weight}", say: "Step {step}: {learnt} errors on the 4070 messages learnt from, {aside} on the 1017 set aside.", start: "All the weights are 0, and the answer is 50% for every message: counted as spam, it gets all the good ones wrong." },
  },
  steps: { run: () => course()[Symbol.iterator]() as IterableIterator<Step>, interval: 130 },
  mount(root, context) {
    const { stepper, t, number } = context, canvas = document.createElement("canvas"), line = element("p", "figures");
    canvas.setAttribute("aria-hidden", "true");
    const until = () => course().slice(0, stepper.index + 1);
    const plot = createPlot(canvas, {
      x: { min: 0, max: STEPS, label: t("x") }, y: { min: 0, max: 15, label: t("y") },
      height: () => Math.max(190, Math.min(320, context.room() - 220)),
      paint(plot) {
        plot.axes();
        // (The first point is out of the drawing: every good message is wrong.)
        const walk = until().slice(1), learnt = walk.map(({ step, learnt }) => ({ x: step, y: (100 * learnt) / wordsLearnt.length })), aside = walk.map(({ step, aside }) => ({ x: step, y: (100 * aside) / wordsAside.length }));
        if (!walk.length) return;
        plot.line(learnt, { dashed: true });
        plot.line(aside);
        plot.points([learnt.at(-1)!], { shape: "ring", size: 9 });
        plot.points([aside.at(-1)!], { shape: "square", size: 8 });
      },
    }, context);
    root.append(canvas, figures([`--- ${t("learnt")}`, `— ${t("aside")}`]), line);
    return () => {
      plot.redraw();
      figures(SHOWN.map((word, i) => t("word", { word, weight: number(stepper.current.weights[i], 2) })), line);
    };
  },
  say: ({ stepper, t }) => t(stepper.index ? "say" : "start", { step: stepper.current.step, learnt: stepper.current.learnt, aside: stepper.current.aside }),
});
