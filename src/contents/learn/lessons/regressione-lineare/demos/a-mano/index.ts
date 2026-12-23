// The line drawn by hand, held at its two ends. (Not yet a slope, an intercept or an error: the text explains them
// after this.)
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { predict, x, y, type Line } from "../../model";
import { beside, between, createChart, daysOf, dragHandles, drawLine, drawStick, share, snap, words } from "../../view";

/** The day to answer for, °C. */
const TOMORROW = 18;
const days = daysOf({ x, y });
interface Ends {
  left: number;
  right: number;
}
const lineOf = ({ left, right }: Readonly<Ends>): Line => ({ a: (right - left) / 20, b: left });
/** The day farthest from the line. */
function farthest(line: Line) {
  const gaps = x.map((v, i) => Math.abs(y[i] - predict(v, line.a, line.b))), gap = Math.max(...gaps);
  return { i: gaps.indexOf(gap), gap };
}

export default defineDemo({
  initial: { left: 18, right: 18 },
  text: {
    it: {
      ...words.it, left: "A 0 gradi", right: "A 20 gradi", tomorrow: "18 °C",
      say: "Per 18 gradi la tua retta risponde {answer} mila bici. Il giorno più lontano è quello a {x} gradi: {gap} mila bici.",
    },
    en: {
      ...words.en, left: "At 0 degrees", right: "At 20 degrees", tomorrow: "18 °C",
      say: "For 18 degrees your line answers {answer} thousand bikes. The farthest day is the one at {x} degrees: {gap} thousand bikes away.",
    },
  },
  mount(root, context) {
    const { store, signal, t: text } = context;
    const chart = createChart(context, {
      height: () => share(context, 230),
      paint(chart) {
        const line = lineOf(store.get()), { i } = farthest(line), { plot } = chart, answer = predict(TOMORROW, line.a, line.b);
        plot.line([{ x: TOMORROW, y: 0 }, { x: TOMORROW, y: answer }, { x: -10, y: answer }], { dashed: true, thin: true });
        plot.text(text("tomorrow"), { x: TOMORROW, y: 0 }, { dy: -6, align: "left" });
        drawStick(chart, days[i], line);
        drawLine(plot, line);
        plot.points(days, { size: 10 });
        plot.highlight(days[i], 10);
        plot.points([{ x: 0, y: line.b }, { x: 20, y: predict(20, line.a, line.b) }], { shape: "square", size: 14 });
      },
    });
    const left = createSlider(context, "left", { label: text("left"), min: 0, max: 40, step: 0.5 });
    const right = createSlider(context, "right", { label: text("right"), min: 0, max: 40, step: 0.5 });
    root.append(chart.canvas, beside("knobs", left.element, right.element));
    dragHandles(chart, () => ({ left: { x: 0, y: store.get().left }, right: { x: 20, y: store.get().right } }), (key, to) => store.set({ [key]: between(snap(to.y, 0.5), 0, 40) }), signal);
    return () => {
      left.update();
      right.update();
      chart.plot.redraw();
    };
  },
  say({ store, t: text }) {
    const line = lineOf(store.get()), { i, gap } = farthest(line);
    return text("say", { answer: predict(TOMORROW, line.a, line.b), x: x[i], gap });
  },
  goals: { near: (state) => farthest(lineOf(state)).gap <= 5 + 1e-9 },
});
