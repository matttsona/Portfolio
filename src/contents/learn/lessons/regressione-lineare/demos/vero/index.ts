// The line learned from 134 days, tried on the 66 kept aside, next to the rule that always answers the mean.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { aside, seen } from "../../days";
import { fitted, judge, mean, predict } from "../../model";
import { createChart, daysOf, drawLine, drawStick, element, share, words } from "../../view";

const line = fitted(seen.x, seen.y), always = { a: 0, b: mean(seen.y) };
const old = daysOf(seen), fresh = daysOf(aside);
interface Step {
  i: number;
  model: ReturnType<typeof judge>;
  base: ReturnType<typeof judge>;
}
function* run(): Generator<Step> {
  for (let i = 0; i < aside.x.length; i++) {
    const x = aside.x.slice(0, i + 1), y = aside.y.slice(0, i + 1);
    yield { i, model: judge(x, y, line), base: judge(x, y, always) };
  }
}

export default defineDemo({
  initial: {},
  text: {
    it: {
      ...words.it, model: "Retta", base: "Sempre la media", mae: "{name}: MAE {mae}, RMSE {rmse}",
      say: "Giorno a {x} gradi. La retta risponde {guess} mila bici, erano {y}: sbaglia di {gap}. La media risponde sempre {mean} e sbaglia di {other}.",
    },
    en: {
      ...words.en, model: "Line", base: "Always the mean", mae: "{name}: MAE {mae}, RMSE {rmse}",
      say: "Day at {x} degrees. The line answers {guess} thousand bikes, there were {y}: off by {gap}. The mean always answers {mean} and is off by {other}.",
    },
  },
  steps: { run, interval: 300 },
  mount(root, context) {
    const { stepper, t: text, number } = context;
    const x = { min: -12, max: 26, step: 5 };
    const chart = createChart(context, {
      x, height: () => share(context, 190, 1, 220, 400),
      paint(chart) {
        const { plot } = chart, { i } = stepper.current;
        plot.points(old, { size: 3, quiet: true, packed: true });
        drawLine(plot, always, { x, dashed: true });
        drawLine(plot, line, { x });
        drawStick(chart, fresh[i], line);
        plot.points(fresh.slice(0, i + 1), { size: 7, packed: true });
        plot.highlight(fresh[i], 9);
      },
    });
    const figures = element("p", "figures"), model = element("span", "total"), base = element("span");
    figures.append(model, base);
    root.append(chart.canvas, figures);
    return () => {
      const { model: mine, base: other } = stepper.current;
      const said = (name: string, { mae, rmse }: typeof mine) => text("mae", { name, mae: number(mae, 2), rmse: number(rmse, 2) });
      model.textContent = said(text("model"), mine);
      base.textContent = said(text("base"), other);
      chart.plot.redraw();
    };
  },
  say({ stepper, t: text, number }) {
    const { x, y } = fresh[stepper.current.i], guess = predict(x, line.a, line.b);
    // The gaps of the figures as they are written, so that a reader's subtraction gives the same.
    const cents = (v: number) => Math.round(v * 100), gap = (answer: number) => number(Math.abs(cents(y) - cents(answer)) / 100, 2);
    return text("say", { x, y, guess, gap: gap(guess), mean: always.b, other: gap(always.b) });
  },
});
