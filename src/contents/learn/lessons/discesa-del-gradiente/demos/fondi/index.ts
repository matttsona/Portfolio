// Where the descent can end badly: a curve with two bottoms, and one almost flat far from its only bottom.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import type { Axis } from "@/scripts/learn/kit/plot";
import { curves, downhill } from "../../model";
import { beside, createSheet, drawCurve, isWide, openAtEnd, share, writer } from "../../view";

const W: Axis = { min: 0, max: 9.5, step: 1 }, RATE = 0.02, STEPS = 40;
interface State {
  curve: string;
  start: number;
}
const of = ({ curve }: Readonly<State>) => curves[curve as keyof typeof curves];
const run = (state: Readonly<State>) => downhill(state.start, of(state).slope, RATE, STEPS);
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { curve: "two", start: 2 },
  text: {
    it: {
      error: "errore", curve: "Curva", two: "Due fondi", flat: "Altopiano", start: "Partenza w",
      begin: "Si parte da w = {w}: l’errore è {error}, la pendenza {slope}.",
      say: "Passo {i}: w = {old} − 0,02 × {after} {new}. Errore {error}.",
    },
    en: {
      error: "error", curve: "Curve", two: "Two bottoms", flat: "Plateau", start: "Start w",
      begin: "The start is w = {w}: the error is {error}, the slope {slope}.",
      say: "Step {i}: w = {old} − 0.02 × {after} {new}. Error {error}.",
    },
  },
  steps: { run, interval: 500 },
  mount(root, context) {
    const { store, stepper, t: text } = context;
    openAtEnd(opened, stepper);
    const sheet = createSheet(context, {
      x: { ...W, label: "w" }, y: { min: 0, max: 70, step: 10, label: text("error") }, height: () => share(context, isWide() ? 260 : 314, 1, 190, 380),
      paint(sheet) {
        const { plot } = sheet, { error } = of(store.get()), points = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!.value).map((w) => ({ x: w, y: error(w) }));
        drawCurve(sheet, error, W);
        plot.points(points, { size: 5, packed: true });
        plot.points([points[0]], { shape: "square", size: 10 });
        plot.points([points.at(-1)!], { size: 11 });
        plot.highlight(points.at(-1)!, 11);
      },
    });
    const curve = createChoice(context, "curve", { label: text("curve"), options: [{ value: "two", text: text("two") }, { value: "flat", text: text("flat") }] });
    const start = createSlider(context, "start", { label: text("start"), min: 0, max: 9.5, step: 0.5 });
    root.append(sheet.canvas, beside("knobs", curve.element, start.element));
    return () => {
      sheet.plot.redraw();
      curve.update();
      start.update();
    };
  },
  say({ store, stepper, t: text, locale }) {
    const { value, slope } = stepper.current, old = stepper.at(stepper.index - 1), write = writer(locale), error = write.plain(of(store.get()).error(value));
    if (!old) return text("begin", { w: value, error, slope: write.plain(slope) });
    return text("say", { i: stepper.index, old: write.plain(old.value, 3), after: write.after(old.slope, 3), new: write.result(value, 3), error });
  },
  goals: { deep: (state) => state.curve === "two" && Math.abs([...run(state)].at(-1)!.value - 8) < 0.1 },
});
