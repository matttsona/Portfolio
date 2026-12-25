// The reader's own answers: in how many worlds they are right 0 times, 1, 2… and the mean, which does not depend on them.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { answers, mean, rightInEachWorld } from "../../model";
import { share } from "../../view";

export default defineDemo({
  initial: { answers },
  text: {
    it: { x: "risposte giuste", y: "mondi", mean: "media", one: "1 caso mai visto, 2 mondi possibili. In media ne indovini {mean}.", say: "{n} casi mai visti, {worlds} mondi possibili. In media ne indovini {mean}." },
    en: { x: "right answers", y: "worlds", mean: "mean", one: "1 case never seen, 2 possible worlds. On average you get {mean} right.", say: "{n} cases never seen, {worlds} possible worlds. On average you get {mean} right." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const piles = () => {
      const { answers } = store.get(), right = rightInEachWorld(answers);
      return answers.concat(0).map((_, n) => right.filter((count) => count === n).length);
    };
    const plot = createPlot(canvas, {
      x: () => ({ min: -0.6, max: store.get().answers.length + 0.6, step: 1, label: t("x") }), y: () => ({ min: 0, max: 1.18 * Math.max(...piles()), step: 0, label: t("y") }), padding: { top: 26, right: 12, bottom: 38, left: 12 }, height: () => share(context, 220, 190, 260),
      paint(plot) {
        plot.axes();
        piles().forEach((worlds, n) => {
          plot.region({ x0: n - 0.36, x1: n + 0.36, y0: 0, y1: worlds }, { level: 0.35 });
          plot.text(String(worlds), { x: n, y: worlds }, { dy: -6 });
        });
        const middle = mean(rightInEachWorld(store.get().answers));
        plot.line([{ x: middle, y: 0 }, { x: middle, y: 1.18 * Math.max(...piles()) }], { dashed: true });
      },
    }, context);
    root.append(canvas);
    return plot.redraw;
  },
  say({ store, t, number }) {
    const { answers } = store.get(), values = { n: answers.length, worlds: 2 ** answers.length, mean: number(mean(rightInEachWorld(answers)), 1) };
    return t(answers.length === 1 ? "one" : "say", values);
  },
  goals: { four: ({ answers }) => mean(rightInEachWorld(answers)) === 4 },
});
