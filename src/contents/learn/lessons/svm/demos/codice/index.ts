// The code's own demo: the border goes down the slope of its cost, pushed by the points inside the street or beyond it.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { pair } from "@/scripts/learn/kit/plane";
import { C, calm, descend, rate } from "../../model";
import { EIGHT, scoreOf, STEPS, widthOf } from "../../samples";
import { createStreet, groups, tall } from "../../view";

type State = { C: number; rate: number; calm: number };
type Step = { step: number; pushing: number; w: number[]; b: number };
const run = ({ C, rate, calm }: Readonly<State>) => descend(EIGHT.x, EIGHT.y, C, rate, calm, STEPS) as Generator<Step>;

export default defineDemo({
  initial: { C, rate, calm } as State,
  accepts: ({ C, rate, calm }) => C > 0 && rate > 0 && calm >= 0,
  text: {
    it: { x: "x₁", y: "x₂", say: "Passo {step}: hanno spinto {pushing} punti su 8. w = ({w1}; {w2}), b = {b}, strada larga {width}." },
    en: { x: "x₁", y: "x₂", say: "Step {step}: {pushing} points out of 8 pushed. w = ({w1}, {w2}), b = {b}, street {width} wide." },
  },
  steps: { run, interval: 90 },
  mount(root, context) {
    const { stepper, t } = context;
    const plane = createStreet(context, {
      reach: 6, labels: { x: t("x"), y: t("y") }, height: () => tall(context, 200, 200, 320), border: () => stepper.current,
      paint({ plot }) {
        groups(plot, EIGHT, 11);
        EIGHT.x.forEach((point, i) => {
          if (EIGHT.y[i] * scoreOf(stepper.current, point) < 1) plot.highlight(pair(point), 10);
        });
      },
    });
    root.append(plane.canvas);
    return () => plane.plot.redraw();
  },
  say({ stepper, t, number }) {
    const { step, pushing, w, b } = stepper.current;
    return t("say", { step, pushing, w1: number(w[0], 2), w2: number(w[1], 2), b: number(b, 2), width: number(widthOf({ w, b }), 2) });
  },
  goals: { wider: (state) => widthOf([...run(state)].at(-1)!) > 6 },
});
