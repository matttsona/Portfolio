// The least squares on screen, term by term: the two means, a rectangle for each day, then the slope and the intercept.
// The same for the six days and for the reader's own numbers.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Axis } from "@/scripts/learn/kit/plot";
import { fit, mean, sumOfSquares } from "./model";
import { createChart, createTable, daysOf, DEGREES, drawLine, share, THOUSANDS, words, type Chart } from "./view";

export interface Numbers {
  x: number[];
  y: number[];
}
export interface Step {
  kind: "means" | "day" | "slope" | "line";
  i: number;
  products: number;
  squares: number;
  a?: number;
  b?: number;
}
export function* count({ x, y }: Numbers): Generator<Step> {
  yield { kind: "means", i: -1, products: 0, squares: 0 };
  let i = 0;
  for (const step of fit(x, y)) {
    if (i < x.length) yield { kind: "day", i, ...step };
    else {
      yield { kind: "slope", i, ...step };
      yield { kind: "line", i, ...step };
    }
    i++;
  }
}

export const countWords = {
  it: {
    ...words.it, table: "Il conto, un giorno per riga", product: "prodotto", square: "quadrato", all: "somme",
    means: "Media delle temperature: {sumX} / {n} {=mx}. Media delle bici: {sumY} / {n} {=my}. Le due medie si incrociano in un punto, e la retta migliore ci passa sempre.",
    day: "Giorno a {x} gradi. Dalla media: {x} − {mxs} {=dx} gradi e {y} − {mys} {=dy} mila bici. Prodotto {dxs} × {dys} {=product}. Quadrato {dxs} × {dxs} {=square}.",
    slope: "Pendenza: somma dei prodotti diviso somma dei quadrati. a = {products} / {squares} {=a}.",
    line: "Intercetta: b = {my} − {as} × {mxs} {=b}. La somma dei quadrati dei residui è {sum}: nessuna retta fa meno.",
  },
  en: {
    ...words.en, table: "The calculation, a day in each row", product: "product", square: "square", all: "sums",
    means: "Mean of the temperatures: {sumX} / {n} {=mx}. Mean of the bikes: {sumY} / {n} {=my}. The two means cross at a point, and the best line always goes through it.",
    day: "Day at {x} degrees. From the mean: {x} − {mxs} {=dx} degrees and {y} − {mys} {=dy} thousand bikes. Product {dxs} × {dys} {=product}. Square {dxs} × {dxs} {=square}.",
    slope: "Slope: sum of the products divided by sum of the squares. a = {products} / {squares} {=a}.",
    line: "Intercept: b = {my} − {as} × {mxs} {=b}. The sum of the squared residuals is {sum}: no line does better.",
  },
};
type Context<T extends Numbers> = DemoContext<T, Step, keyof (typeof countWords)["it"]>;

export function createCount<T extends Numbers>(context: Context<T>, { rest, x = DEGREES, y = THOUSANDS }: { rest: number; x?: Axis; y?: Axis }): { chart: Chart; update(): void } {
  const { store, stepper, t: text, number } = context;
  let grown = 1, before = stepper.index;
  const chart = createChart(context, {
    x, y, height: () => share(context, rest, 1, 200, 380),
    paint({ plot }) {
      const data = store.get(), { kind, i, a, b } = stepper.current, mx = mean(data.x), my = mean(data.y), days = daysOf(data);
      if (kind === "day") {
        const far = { x: mx + (data.x[i] - mx) * grown, y: my + (data.y[i] - my) * grown };
        plot.region({ x0: mx, x1: far.x, y0: my, y1: far.y }, { level: 0.25 });
        plot.line([{ x: mx, y: my }, { x: far.x, y: my }, far, { x: mx, y: far.y }, { x: mx, y: my }], { thin: true });
      }
      plot.line([{ x: mx, y: y.min }, { x: mx, y: y.max }], { dashed: true, thin: true, symbol: "mx" });
      plot.line([{ x: x.min, y: my }, { x: x.max, y: my }], { dashed: true, thin: true, symbol: "my" });
      if (a !== undefined && b !== undefined) {
        // It turns around the point of the means, up to its slope.
        const slope = kind === "slope" ? a * grown : a;
        drawLine(plot, { a: slope, b: my - slope * mx }, { x, y });
        if (kind === "line" && x.min < 0 && b > y.min && b < y.max) {
          plot.points([{ x: 0, y: b }], { shape: "square", size: 10 });
          plot.text(`b ${Number.isInteger(Number(b.toFixed(6))) ? "=" : "≈"} ${number(b)}`, { x: 0, y: b }, { align: "right", dy: -10 });
        }
      }
      plot.points(days, { size: 10 });
      plot.points([{ x: mx, y: my }], { shape: "cross", size: 10 });
      if (kind === "day") plot.highlight(days[i], 10);
    },
  });
  const table = createTable([{ text: "x" }, { text: "y" }, { text: "x − x̄" }, { text: "y − ȳ" }, { text: text("product") }, { text: text("square") }], text("table"));
  context.more.append(table.element);
  return {
    chart,
    update() {
      const data = store.get(), now = stepper.index, { kind, products, squares } = stepper.current, mx = mean(data.x), my = mean(data.y);
      const read = kind === "means" ? 0 : Math.min(now, data.x.length);
      table.update(data.x.map((v, i) => {
        const dx = v - mx, dy = data.y[i] - my;
        return [number(v), number(data.y[i]), ...(i < read ? [dx, dy, dx * dy, dx * dx].map((n) => number(n)) : ["", "", "", ""])];
      }), [text("all"), "", "", "", number(products), number(squares)], kind === "day" ? read - 1 : undefined);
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
    },
  };
}

/** The sentence of a step, with its calculation. */
export function sayCount<T extends Numbers>({ store, stepper, t: text, number }: Context<T>): string {
  const { x, y } = store.get(), { kind, i, products, squares, a, b } = stepper.current, mx = mean(x), my = mean(y);
  /** In brackets after a sign, if it is below zero. */
  const after = (value: number) => (value < 0 && number(value) !== "0" ? `(${number(value)})` : number(value));
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  if (kind === "means") return text("means", { sumX: sum(x), sumY: sum(y), n: x.length, mx, my });
  if (kind === "slope") return text("slope", { products, squares, a: a! });
  if (kind === "line") return text("line", { my, as: after(a!), mxs: after(mx), b: b!, sum: sumOfSquares(x, y, a!, b!) });
  const dx = x[i] - mx, dy = y[i] - my;
  return text("day", { x: x[i], y: y[i], mxs: after(mx), mys: after(my), dx, dy, dxs: after(dx), dys: after(dy), product: dx * dy, square: dx * dx });
}
