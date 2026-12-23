// The signs of the formulas, each on the thing it stands for: the day and the line are the reader's.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { mean, predict, sumOfSquares, x, y } from "../../model";
import { beside, createChart, daysOf, drawLine, drawSquare, drawStick, share, words } from "../../view";

const days = daysOf({ x, y }), mx = mean(x), my = mean(y);

export default defineDemo({
  initial: { a: 0.8, b: 10, i: 5 },
  text: {
    it: { ...words.it, day: "Giorno i", say: "Giorno {i}: x = {x}, y = {y}, ŷ = {guess}, e {=residual}. Con questa retta S(a, b) {=sum}." },
    en: { ...words.en, day: "Day i", say: "Day {i}: x = {x}, y = {y}, ŷ = {guess}, e {=residual}. With this line S(a, b) {=sum}." },
  },
  mount(root, context) {
    const { store, t: text } = context;
    const chart = createChart(context, {
      height: () => share(context, 270, 1, 200, 380),
      paint(chart) {
        const { a, b, i } = store.get(), { plot } = chart, day = days[i - 1], guess = predict(day.x, a, b);
        const left = day.x > 20 ? "right" : "left", dx = day.x > 20 ? -0.6 : 0.6;
        plot.line([{ x: mx, y: 0 }, { x: mx, y: 40 }], { dashed: true, thin: true, symbol: "mx" });
        plot.line([{ x: -10, y: my }, { x: 27, y: my }], { dashed: true, thin: true, symbol: "my" });
        plot.text("x̄", { x: mx, y: 40 }, { symbol: "mx", dy: 10 });
        plot.text("ȳ", { x: -9.4, y: my }, { symbol: "my", dy: -4 });
        for (const other of days) drawSquare(chart, other, { a, b }, { symbol: "S" });
        plot.line([{ x: day.x, y: 0 }, { x: day.x, y: Math.min(day.y, guess) }], { thin: true, symbol: "x" });
        drawLine(plot, { a, b }, { symbol: "a" });
        drawStick(chart, day, { a, b }, "e");
        plot.points(days, { size: 9, quiet: true, symbol: "y" });
        plot.points([day], { size: 11, symbol: "y" });
        plot.points([{ x: day.x, y: guess }], { shape: "square", size: 9, symbol: "yhat" });
        plot.points([{ x: 0, y: b }], { shape: "square", size: 9, symbol: "b" });
        plot.text("b", { x: -0.8, y: b }, { align: "right", symbol: "b", dy: -4 });
        plot.text("x", { x: day.x + dx, y: 0 }, { align: left, dy: -6, symbol: "x" });
        plot.text("y", { x: day.x + dx, y: day.y }, { align: left, dy: day.y >= guess ? -6 : 12, symbol: "y" });
        plot.text("ŷ", { x: day.x + dx, y: guess }, { align: left, dy: day.y >= guess ? 14 : -8, symbol: "yhat" });
      },
    });
    const knobs = [
      createSlider(context, "i", { label: text("day"), min: 1, max: x.length, symbol: "i" }),
      createSlider(context, "a", { label: text("slope"), min: -1, max: 2, step: 0.1, symbol: "a" }),
      createSlider(context, "b", { label: text("intercept"), min: 0, max: 30, symbol: "b" }),
    ];
    root.append(chart.canvas, beside("knobs", ...knobs.map(({ element }) => element)));
    return () => {
      for (const knob of knobs) knob.update();
      chart.plot.redraw();
    };
  },
  say({ store, t: text }) {
    const { a, b, i } = store.get(), guess = predict(x[i - 1], a, b);
    return text("say", { i, x: x[i - 1], y: y[i - 1], guess, residual: y[i - 1] - guess, sum: sumOfSquares(x, y, a, b) });
  },
});
