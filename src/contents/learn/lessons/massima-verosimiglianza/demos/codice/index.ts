// The reader's own tosses: the log-likelihood of every probability, and its top.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { best, logLikelihood, tosses } from "../../model";
import { curve, tall } from "../../view";

export default defineDemo({
  initial: { tosses },
  text: {
    it: { x: "probabilità di «su», %", y: "log-verosimiglianza", say: "{up} volte su, in {all} lanci. La cima è a {best}%, con log-verosimiglianza {top}." },
    en: { x: "probability of “up”, %", y: "log-likelihood", say: "{up} times up, in {all} tosses. The top is at {best}%, with a log-likelihood of {top}." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const floor = () => {
      const { tosses } = store.get();
      return Math.floor(logLikelihood(tosses, best(tosses)) - Math.max(4, 0.8 * tosses.length));
    };
    const plot = createPlot(canvas, {
      x: { min: 0, max: 100, step: 25, label: t("x") }, y: () => ({ min: floor(), max: 0, label: t("y") }),
      padding: { top: 26, right: 14, bottom: 38, left: 44 }, height: () => tall(context, 200, 190, 280),
      paint(plot) {
        const { tosses } = store.get(), top = best(tosses);
        plot.axes();
        plot.line(curve((p) => logLikelihood(tosses, p)).filter(({ y }) => y >= floor()));
        plot.line([{ x: 100 * top, y: floor() }, { x: 100 * top, y: logLikelihood(tosses, top) }], { dashed: true });
        plot.points([{ x: 100 * top, y: logLikelihood(tosses, top) }], { size: 10 });
      },
    }, context);
    root.append(canvas);
    return plot.redraw;
  },
  say({ store, t, number }) {
    const { tosses } = store.get(), top = best(tosses);
    return t("say", { up: tosses.filter((toss) => toss === 1).length, all: tosses.length, best: number(100 * top, 0), top: number(logLikelihood(tosses, top), 2) });
  },
  goals: { quarter: ({ tosses }) => Math.abs(best(tosses) - 0.25) < 1e-9 },
});
