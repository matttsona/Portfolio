// The code's own demo: eight messages, and the reader's rate and steps.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { costOf, learn, rate, sigmoid, steps, x, y } from "../../model";
import { element, figures, MOST } from "../../view";
import { createPlot } from "@/scripts/learn/kit/plot";

export default defineDemo({
  initial: { x, y, rate, steps },
  accepts: ({ x, y }) => x.length === y.length,
  text: {
    it: { x: "cifre", y: "spam, %", w: "w {=w}", b: "b {=b}", say: "Passo {n}: costo medio {cost}.", half: "Passo {n}: costo medio {cost}, il 50% è a {half} cifre." },
    en: { x: "digits", y: "spam, %", w: "w {=w}", b: "b {=b}", say: "Step {n}: mean cost {cost}.", half: "Step {n}: mean cost {cost}, 50% is at {half} digits." },
  },
  steps: { run: ({ x, y, rate, steps }) => learn(x, y, rate, steps), interval: 40 },
  mount(root, context) {
    const { store, stepper, t, number } = context, canvas = document.createElement("canvas"), line = element("p", "figures");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: MOST, label: t("x") }, y: { min: 0, max: 100, label: t("y") }, height: () => Math.max(170, Math.min(260, context.room() - 220)),
      paint(plot) {
        const { x, y } = store.get(), { w, b } = stepper.current;
        plot.axes();
        plot.line(Array.from({ length: 121 }, (_, i) => ({ x: i / 4, y: 100 * sigmoid((w * i) / 4 + b) })));
        plot.points(x.map((v, i) => ({ x: v, y: 100 * y[i] })), { shape: "square", size: 8 });
      },
    }, context);
    root.append(canvas, line);
    return () => {
      plot.redraw();
      figures([t("w", { w: number(stepper.current.w, 2) }), t("b", { b: number(stepper.current.b, 2) })], line);
    };
  },
  say({ store, stepper, t, number }) {
    const { x, y } = store.get(), { w, b } = stepper.current, half = -b / w;
    return t(half > 0 && half < MOST ? "half" : "say", { n: stepper.index, cost: number(costOf(x, y, w, b), 3), half: number(half, 1) });
  },
});
