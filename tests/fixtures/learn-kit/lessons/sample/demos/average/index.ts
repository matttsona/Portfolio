import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot, type Point } from "@/scripts/learn/kit/plot";
import { movingAverage, values, width } from "./algorithm";

/** The middle of a window: where its average is written. */
const middle = (start: number, width: number) => start + 1 + (width - 1) / 2;

export default defineDemo({
  initial: { values, width },
  text: {
    it: {
      key: "● misura   ■ media della finestra",
      hour: "ora",
      degrees: "gradi",
      width: "Larghezza della finestra",
      say: "Dall'ora {from} all'ora {to}: {terms} = {sum}. {sum} ÷ {width} {=average}: la media va scritta al centro della finestra.",
    },
    en: {
      key: "● measurement   ■ average of the window",
      hour: "hour",
      degrees: "degrees",
      width: "Width of the window",
      say: "From hour {from} to hour {to}: {terms} = {sum}. {sum} ÷ {width} {=average}: the average is written at the middle of the window.",
    },
  },
  steps: { run: ({ values, width }) => movingAverage(values, width) },
  mount(root, context) {
    const { store, stepper, t } = context;
    const canvas = document.createElement("canvas"), key = document.createElement("p");
    canvas.setAttribute("aria-hidden", "true");
    key.className = "demo-key";
    key.append(...t("key").split("   ").map((text, i) => {
      const item = document.createElement("span");
      item.dataset.symbol = ["x", "m"][i];
      item.textContent = text;
      return item;
    }));
    /** Where the window is drawn: it slides to its place. */
    let shown = stepper.current.start;
    const plot = createPlot(canvas, {
      x: () => ({ min: 0.5, max: store.get().values.length + 0.5, step: 1, label: t("hour") }),
      y: () => ({ min: Math.min(0, ...store.get().values), max: Math.max(20, ...store.get().values) + 2, label: t("degrees") }),
      paint(plot) {
        const { values, width } = store.get(), { averages } = stepper.current;
        plot.region({ x0: shown + 0.5, x1: shown + width + 0.5 }, { symbol: "k" });
        plot.axes();
        // The average is written once the window has got there.
        const written = shown === stepper.current.start ? averages : averages.slice(0, -1);
        const line: Point[] = written.map((y, start) => ({ x: middle(start, width), y }));
        plot.line(line, { symbol: "m" });
        plot.points(values.map((y, i) => ({ x: i + 1, y })), { symbol: "x" });
        plot.points(line, { symbol: "m", shape: "square", size: 8 });
        if (written === averages) plot.highlight(line[line.length - 1]);
      },
    }, context);
    const slider = createSlider(context, "width", { label: t("width"), min: 1, max: 5, symbol: "k" });
    root.append(key, canvas, slider.element);
    let step = stepper.index;
    return () => {
      slider.update();
      const from = shown, to = stepper.current.start;
      if (step === stepper.index) {
        shown = to;
        return plot.redraw();
      }
      step = stepper.index;
      context.glide((progress) => {
        shown = from + (to - from) * progress;
        plot.redraw();
      });
    };
  },
  say({ store, stepper, t, number }) {
    const { values, width } = store.get(), { start, sum, averages } = stepper.current;
    const terms = values.slice(start, start + width).map((value) => number(value)).join(" + ");
    return t("say", { from: start + 1, to: start + width, terms, sum, width, average: averages[averages.length - 1] });
  },
});
