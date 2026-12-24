// The steps that only go up: the messages come in order of total, and a step lower than the one before is joined to it.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { isotonic, share, spam } from "../../model";
import { percent, tall } from "../../view";

export default defineDemo({
  initial: { spam },
  text: {
    it: { x: "messaggi, dal totale più basso", y: "spam, %", say: "Gradini: {steps}.", down: "L’ultimo è più basso di quello prima: si uniscono.", end: "Finito: ogni gradino è più alto del precedente, o uguale." },
    en: { x: "messages, from the lowest total", y: "spam, %", say: "Steps: {steps}.", down: "The last one is lower than the one before: they are joined.", end: "Done: every step is higher than the one before, or the same." },
  },
  steps: {
    *run({ spam }) {
      for (const steps of isotonic(spam)) yield [...steps];
    },
    interval: 1100,
  },
  mount(root, context) {
    const { store, stepper, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: () => ({ min: 0, max: store.get().spam.length, step: 0, label: t("x") }), y: { min: -8, max: 108, step: 50, label: t("y") },
      padding: { top: 24, right: 12, bottom: 30, left: 34 }, height: () => tall(context, 200, 180, 280),
      paint(plot) {
        const { spam } = store.get(), steps = stepper.current, come = steps.reduce((sum, { count }) => sum + count, 0);
        plot.axes();
        let at = 0;
        const line = steps.flatMap((step) => {
          const edges = [at, (at += step.count)];
          return edges.map((x) => ({ x, y: 100 * share(step) }));
        });
        const now = steps.at(-1)!;
        plot.region({ x0: come - now.count, x1: come, y0: 0, y1: 100 }, { level: 0.0625 });
        plot.line(line);
        const dots = spam.map((y, i) => ({ x: i + 0.5, y: 100 * y }));
        plot.points(dots.slice(come), { size: 9, quiet: true });
        plot.points(dots.slice(0, come), { size: 9 });
      },
    }, context);
    root.append(canvas);
    return plot.redraw;
  },
  say(context) {
    const { stepper, t } = context, steps = stepper.current, [before, last] = steps.slice(-2);
    const said = t("say", { steps: steps.map((step) => percent(context, share(step), 0)).join("; ") });
    return last && share(before) > share(last) ? `${said} ${t("down")}` : stepper.done ? `${said} ${t("end")}` : said;
  },
  goals: {
    /** Good messages and spam, and a single step in the end. */
    flat: ({ spam }) => new Set(spam).size === 2 && [...isotonic(spam)].at(-1)!.length === 1,
  },
});
