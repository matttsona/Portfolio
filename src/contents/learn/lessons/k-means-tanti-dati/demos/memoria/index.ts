// How much an old handful still counts: always as much as a new one, or less and less.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { createCanvas, tall } from "../../view";

const OLDEST = 30, LOOK = 10, left = (step: number, ago: number) => 100 * (1 - step / 100) ** ago;

export default defineDemo({
  initial: { step: 0 },
  text: {
    it: { step: "Passo", ago: "manciate fa", weight: "quanto conta, %", none: "Passo 0: nessuna manciata perde peso. È la media di prima.", say: "Passo {step}%. Rispetto all’ultima manciata, quella di 10 fa conta {ten} su cento, quella di 30 fa {thirty} su cento." },
    en: { step: "Step", ago: "handfuls ago", weight: "how much it counts, %", none: "Step 0: no handful loses weight. It is the mean of before.", say: "Step {step}%. Beside the last handful, the one of 10 ago counts {ten} in a hundred, the one of 30 ago {thirty} in a hundred." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = createCanvas();
    const plot = createPlot(canvas, {
      x: { min: 0, max: OLDEST, step: 10, label: t("ago") }, y: { min: 0, max: 100, step: 25, label: t("weight") }, height: () => tall(context, 260, 190, 280),
      paint(plot) {
        const { step } = store.get();
        plot.axes();
        plot.line([{ x: 0, y: 50 }, { x: OLDEST, y: 50 }], { dashed: true, thin: true });
        for (let ago = 0; ago <= OLDEST; ago++) plot.region({ x0: ago - 0.3, x1: ago + 0.3, y0: 0, y1: left(step, ago) }, { level: ago === LOOK ? 1 : 0.5 });
      },
    }, context);
    const step = createSlider(context, "step", { label: t("step"), min: 0, max: 30, show: (value) => `${value}%` });
    root.append(canvas, step.element);
    return () => {
      step.update();
      plot.redraw();
    };
  },
  say: ({ store, t }) => {
    const { step } = store.get(), [ten, thirty] = [LOOK, OLDEST].map((ago) => (left(step, ago) < 1 ? Number(left(step, ago).toPrecision(1)) : Math.round(left(step, ago))));
    return step ? t("say", { step, ten, thirty }) : t("none");
  },
  goals: { half: ({ step }) => Math.abs(left(step, LOOK) - 50) < 5 },
});
