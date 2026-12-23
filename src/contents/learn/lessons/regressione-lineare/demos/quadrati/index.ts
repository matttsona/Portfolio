// The sum of squares of one line, a day at a time: the stick, its square, the sum so far.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { walk, x, y } from "../../model";
import { beside, createChart, createTable, daysOf, drawLine, drawSquare, drawStick, share, words } from "../../view";

const days = daysOf({ x, y });

export default defineDemo({
  initial: { a: 0.5, b: 12 },
  text: {
    it: {
      ...words.it, table: "Il conto, un giorno per riga", residual: "residuo", square: "quadrato", all: "somma",
      say: "A {x} gradi la retta risponde {guess}, le bici vere sono {y}. Residuo {y} − {shown} {=residual}. Quadrato {factor} × {factor} {=square}. Somma finora {sum}.",
      end: "Finito: la somma dei quadrati di questa retta è {sum}.",
    },
    en: {
      ...words.en, table: "The calculation, a day in each row", residual: "residual", square: "square", all: "sum",
      say: "At {x} degrees the line answers {guess}, the real bikes are {y}. Residual {y} − {shown} {=residual}. Square {factor} × {factor} {=square}. Sum so far {sum}.",
      end: "Done: the sum of squares of this line is {sum}.",
    },
  },
  steps: { run: ({ a, b }) => walk(x, y, a, b), interval: 1900 },
  mount(root, context) {
    const { store, stepper, t: text, number } = context;
    let grown = 1, before = stepper.index;
    const chart = createChart(context, {
      height: () => share(context, 210, 1, 200, 400),
      paint(chart) {
        const { a, b } = store.get(), { plot } = chart, now = stepper.index;
        for (let i = 0; i <= now; i++) if (i !== now) drawSquare(chart, days[i], { a, b });
        drawSquare(chart, days[now], { a, b }, { strong: true, grown });
        drawLine(plot, { a, b });
        for (let i = 0; i <= now; i++) drawStick(chart, days[i], { a, b });
        plot.points(days.filter((_, i) => i > now), { size: 10, quiet: true });
        plot.points(days.slice(0, now + 1), { size: 10 });
        plot.highlight(days[now], 10);
      },
    });
    const slope = createSlider(context, "a", { label: text("slope"), min: -1, max: 2, step: 0.1 }), intercept = createSlider(context, "b", { label: text("intercept"), min: 0, max: 30 });
    const table = createTable([{ text: "x" }, { text: "y" }, { text: "ŷ" }, { text: text("residual") }, { text: text("square") }], text("table"));
    root.append(chart.canvas, beside("knobs", slope.element, intercept.element));
    context.more.append(table.element);
    return () => {
      const now = stepper.index, rows = Array.from({ length: now + 1 }, (_, i) => stepper.at(i)!);
      slope.update();
      intercept.update();
      table.update(rows.map(({ i, guess, residual, square }) => [x[i], y[i], guess, residual, square].map((v) => number(v))), [text("all"), "", "", "", number(stepper.current.sum)], now);
      const came = now === before + 1;
      before = now;
      if (!came) {
        grown = 1;
        return chart.plot.redraw();
      }
      context.glide((progress) => {
        grown = progress;
        chart.plot.redraw();
      });
    };
  },
  say({ stepper, t: text, number }) {
    const { i, guess, residual, square, sum } = stepper.current;
    const inBrackets = (value: number) => (value < 0 ? `(${number(value)})` : number(value));
    const step = text("say", { x: x[i], y: y[i], guess, shown: inBrackets(guess), residual, factor: inBrackets(residual), square, sum });
    return stepper.done ? `${step} ${text("end", { sum })}` : step;
  },
});
