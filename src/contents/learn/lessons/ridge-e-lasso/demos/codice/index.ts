// The code's own demo: one weight at a time, with the pull of its column and what the brake takes away.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { absolute, descend, squared } from "../../model";
import { FIVE, FIVE_DAYS } from "../../samples";
import { drawing, nameOf, NAMES, tall } from "../../view";

const ROUNDS = 3;
interface State {
  absolute: number;
  squared: number;
}
type Step = { round: number; j: number; pull: number; size: number; w: number[] };
const run = ({ absolute, squared }: Readonly<State>) => descend(FIVE_DAYS.x, FIVE_DAYS.y, absolute, squared, ROUNDS) as Generator<Step>;

export default defineDemo({
  initial: { absolute, squared },
  accepts: ({ absolute, squared }) => absolute >= 0 && squared >= 0,
  text: {
    it: {
      weight: "peso", say: "Giro {round}, {name}. Spinta {pull}, metà del freno {half}: peso {rest} / {size} {=w}.",
      zero: "Giro {round}, {name}. Spinta {pull}, metà del freno {half}: la spinta non la supera, il peso è 0.",
    },
    en: {
      weight: "weight", say: "Round {round}, {name}. Pull {pull}, half the brake {half}: weight {rest} / {size} {=w}.",
      zero: "Round {round}, {name}. Pull {pull}, half the brake {half}: the pull is not above it, the weight is 0.",
    },
  },
  steps: { run, interval: 1200 },
  mount(root, context) {
    const { stepper, locale, number, t } = context, canvas = drawing(), rows = FIVE.length;
    const plot = createPlot(canvas, {
      x: { min: -4, max: 10, step: 4, label: t("weight") }, y: { min: 0, max: rows, step: 0 }, padding: { top: 6, right: 12, bottom: 36, left: 116 }, height: () => tall(context, 330, 170, 250),
      paint(plot) {
        const { w, j } = stepper.current;
        plot.axes();
        w.forEach((value, i) => {
          const y = rows - i - 0.5;
          plot.region({ x0: Math.min(0, value), x1: Math.max(0, value), y0: y - 0.28, y1: y + 0.28 }, { level: i === j ? 1 : 0.4 });
          plot.text(`${i === j ? "› " : ""}${NAMES[locale][FIVE[i]]}\u00a0`, { x: -4, y }, { align: "right", dy: 4 });
          plot.text(`\u00a0${number(value)}`, { x: Math.max(0, value), y }, { align: "left", dy: 4 });
        });
        plot.line([{ x: 0, y: 0 }, { x: 0, y: rows }], { thin: true });
      },
    }, context);
    root.append(canvas);
    return () => plot.redraw();
  },
  say({ store, stepper, t, locale }) {
    const { round, j, pull, size, w } = stepper.current, { absolute, squared } = store.get(), half = absolute / 2;
    const values = { round: round + 1, name: nameOf(FIVE[j], locale), pull, half };
    return w[j] ? t("say", { ...values, rest: w[j] * (size + squared), size: size + squared, w: w[j] }) : t("zero", values);
  },
  goals: { alone: (state) => [...run(state)].at(-1)!.w.filter(Boolean).length === 1 },
});
