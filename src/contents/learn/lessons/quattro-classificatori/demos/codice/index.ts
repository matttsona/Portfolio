// The code's own demo: the differences between Naive Bayes and logistic regression one at a time, their mean, how much they vary.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { differences, draws, mean, spread } from "../../model";
import { errorsOf } from "../../results";
import { piled, share } from "../../view";

const NB = errorsOf("nb"), LR = errorsOf("lr");
export type Step = { at: "one" | "mean" | "spread"; seen: number[] };
export function* walk(draws: number): Generator<Step> {
  const all = differences(NB.slice(0, draws), LR.slice(0, draws));
  for (let i = 1; i <= all.length; i++) yield { at: "one", seen: all.slice(0, i) };
  yield { at: "mean", seen: all };
  yield { at: "spread", seen: all };
}

export default defineDemo({
  initial: { draws },
  text: {
    it: { x: "errori in più della logistica", one: "Sorteggio {i}: logistica {b}, Naive Bayes {a}. Differenza {b} − {a} = {d}.", mean: "La somma è {sum}, i sorteggi {n}. La media è {m}.", spread: "La differenza varia di {s} da un sorteggio all’altro. La media, {m}, è {verdict}.", less: "più piccola: non basta per decidere", more: "più grande" },
    en: { x: "extra errors of the logistic", one: "Draw {i}: logistic {b}, Naive Bayes {a}. Difference {b} − {a} = {d}.", mean: "The sum is {sum}, the draws {n}. The mean is {m}.", spread: "The difference varies by {s} from one draw to the next. The mean, {m}, is {verdict}.", less: "smaller: not enough to decide", more: "larger" },
  },
  steps: { run: ({ draws }) => walk(draws), interval: 600 },
  mount(root, context) {
    const { stepper, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: -6, max: 10, step: 2, label: t("x") }, y: { min: -0.6, max: 6, step: 0 }, padding: { top: 10, left: 8, right: 14 }, height: () => share(context, 210, 180, 280),
      paint(plot) {
        const { at, seen } = stepper.current, points = piled(seen, 0, 0.95), middle = mean(seen);
        if (at === "spread") plot.region({ x0: middle - spread(seen), x1: middle + spread(seen) }, { level: 0.125 });
        plot.axes();
        plot.line([{ x: 0, y: -0.6 }, { x: 0, y: 6 }], { thin: true });
        if (at !== "one") plot.line([{ x: middle, y: -0.6 }, { x: middle, y: 6 }], { dashed: true });
        plot.points(points, { shape: "disc", size: 9 });
        if (at === "one") plot.highlight(points.at(-1)!, 9);
      },
    }, context);
    root.append(canvas);
    return () => plot.redraw();
  },
  say({ stepper, t, number }) {
    const { at, seen } = stepper.current, i = seen.length, middle = mean(seen);
    if (at === "one") return t("one", { i, a: NB[i - 1], b: LR[i - 1], d: number(seen[i - 1]) });
    if (at === "mean") return t("mean", { sum: number(middle * i), n: i, m: number(middle) });
    return t("spread", { s: number(spread(seen)), m: number(middle), verdict: t(Math.abs(middle) < spread(seen) ? "less" : "more") });
  },
});
