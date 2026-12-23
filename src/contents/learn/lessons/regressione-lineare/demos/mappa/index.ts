// Every line is a point of the map, and the map says how large its sum of squares is.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { createPlot, type Axis, type Point } from "@/scripts/learn/kit/plot";
import { createRelief } from "@/scripts/learn/kit/relief";
import { fitted, sumOfSquares, x, y } from "../../model";
import { beside, between, createChart, daysOf, drawLine, drawSquare, drawStick, element, isWide, share, snap, words } from "../../view";

const A: Axis = { min: -0.4, max: 2, step: 0.4 }, B: Axis = { min: 0, max: 20, step: 5 };
const LEVELS = [50, 100, 200, 400, 800, 1600];
const PAD = { top: 24, right: 12, bottom: 36, left: 30 };
const days = daysOf({ x, y }), lowest = fitted(x, y);
const total = (a: number, b: number) => sumOfSquares(x, y, a, b);
/** Where a level crosses the line b = 10, to the right of the bottom: there its number is written. */
const crossing = (level: number) => lowest.a + Math.sqrt((level - total(lowest.a, lowest.b)) / x.reduce((sum, v) => sum + v * v, 0));

/** The lines tried in this visit, in both languages. */
interface Trail {
  points: Point[];
  least: number;
}
const trails = new WeakMap<object, Trail>();

export default defineDemo({
  initial: { a: 0, b: 18 },
  text: {
    it: { ...words.it, slopeAxis: "pendenza a", interceptAxis: "intercetta b", say: "Retta con a = {a} e b = {b}: somma dei quadrati {sum}. La più bassa trovata finora: {least}." },
    en: { ...words.en, slopeAxis: "slope a", interceptAxis: "intercept b", say: "Line with a = {a} and b = {b}: sum of squares {sum}. The lowest found so far: {least}." },
  },
  mount(root, context) {
    const { store, signal, t: text } = context;
    const trail = trails.get(store) ?? { points: [], least: Infinity };
    trails.set(store, trail);
    const height = () => (isWide() ? share(context, 170, 1, 220, 380) : share(context, 170, 0.5, 165, 300));
    const chart = createChart(context, {
      height,
      paint(chart) {
        const line = store.get();
        for (const day of days) drawSquare(chart, day, line);
        drawLine(chart.plot, line);
        for (const day of days) drawStick(chart, day, line);
        chart.plot.points(days, { size: 9 });
      },
    });
    const canvas = element("canvas") as HTMLCanvasElement, relief = createRelief(total, LEVELS);
    canvas.setAttribute("aria-hidden", "true");
    const map = createPlot(canvas, {
      x: { ...A, label: text("slopeAxis") }, y: { ...B, label: text("interceptAxis") }, padding: PAD, height,
      paint(plot) {
        const { a, b } = store.get();
        relief.paint(canvas, A, B, PAD);
        plot.axes();
        for (const level of [100, 400, 1600]) plot.text(String(level), { x: crossing(level), y: lowest.b }, { dy: 4, align: level === 1600 ? "right" : "center" });
        if (trail.points.length) plot.points(trail.points, { size: 3, packed: true });
        plot.points([{ x: a, y: b }], { size: 12 });
        plot.highlight({ x: a, y: b }, 11);
      },
    }, context);
    const put = (to: Point) => store.set({ a: between(snap(to.x, 0.05), A.min, A.max), b: between(snap(to.y, 0.5), B.min, B.max) });
    dragPoint(canvas, map, {
      grab(at, touch) {
        const { a, b } = store.get(), reach = touch ? 32 : 16;
        const across = ((at.x - a) / (A.max - A.min)) * (canvas.clientWidth - PAD.left - PAD.right), up = ((at.y - b) / (B.max - B.min)) * (canvas.clientHeight - PAD.top - PAD.bottom);
        return Math.hypot(across, up) <= reach ? {} : null;
      },
      from: () => ({ x: store.get().a, y: store.get().b }),
      move: (_, to) => put(to),
      place: put,
    }, signal);
    const slope = createSlider(context, "a", { label: text("slope"), min: A.min, max: A.max, step: 0.05 }), intercept = createSlider(context, "b", { label: text("intercept"), min: B.min, max: B.max, step: 0.5 });
    root.append(beside("drawings", chart.canvas, canvas), beside("knobs", slope.element, intercept.element));
    return () => {
      const { a, b } = store.get(), last = trail.points.at(-1);
      if (last?.x !== a || last.y !== b) trail.points = [...trail.points.slice(-59), { x: a, y: b }];
      trail.least = Math.min(trail.least, Number(total(a, b).toFixed(6)));
      // The drawings first: they read their size, and after the sliders have changed that costs a layout of the page.
      chart.plot.redraw();
      map.redraw();
      slope.update();
      intercept.update();
    };
  },
  say({ store, t: text }) {
    const { a, b } = store.get();
    return text("say", { a, b, sum: total(a, b), least: trails.get(store)?.least ?? total(a, b) });
  },
  goals: { bottom: ({ a, b }) => total(a, b) < 40 },
});
