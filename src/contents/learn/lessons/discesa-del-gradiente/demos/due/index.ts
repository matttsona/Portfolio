// Two parameters on the map of the previous lesson: both slopes at once, across the valley and then along it.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import type { Point } from "@/scripts/learn/kit/plot";
import { degrees, descend, errorOf, slopes, y, type Line } from "../../model";
import { beside, between, createDays, createMap, drawTrail, element, MAPS, pair, pointOf, snap, stops, writer, type Sheet } from "../../view";

const STEPS = 1000, AT = stops(STEPS);
interface State {
  a: number;
  b: number;
  rate: number;
}
interface Step extends Line {
  i: number;
}
/** All the updates are worked out; the steps shown are the first ones, then fewer and fewer. */
function* run({ a, b, rate }: Readonly<State>): Generator<Step> {
  let i = 0;
  for (const line of descend(degrees, y, a, b, rate, STEPS)) {
    if (AT.includes(i)) yield { i, ...line };
    i++;
  }
}
const known = new Map<string, number>();
function ending(state: Readonly<State>): number {
  const key = `${state.a} ${state.b} ${state.rate}`;
  if (!known.has(key)) known.set(key, errorOf(degrees, y, [...run(state)].at(-1)!));
  return known.get(key)!;
}

export default defineDemo({
  initial: { a: 0, b: 0, rate: 0.0005 },
  text: {
    it: {
      rate: "Tasso", last: "Dopo 1000 passi: errore {error}", lost: "Dopo 1000 passi: errore oltre ogni misura",
      begin: "Si parte da a = {a} e b = {b}: l’errore è {error}.",
      say: "Passo {i}. Pendenze: {slopeA} per a, {slopeB} per b. Nuova a = {oldA} − {rate} × {afterA} {a}. Nuova b = {oldB} − {rate} × {afterB} {b}. Errore {error}.",
      jump: "Dal passo {from} al passo {i}: a va da {oldA} a {newA}, b da {oldB} a {newB}. Errore {error}.",
      far: "Passo {i}: la discesa è uscita dalla mappa, e l’errore continua a crescere.",
    },
    en: {
      rate: "Rate", last: "After 1000 steps: error {error}", lost: "After 1000 steps: error beyond measure",
      begin: "The start is a = {a} and b = {b}: the error is {error}.",
      say: "Step {i}. Slopes: {slopeA} for a, {slopeB} for b. New a = {oldA} − {rate} × {afterA} {a}. New b = {oldB} − {rate} × {afterB} {b}. Error {error}.",
      jump: "From step {from} to step {i}: a goes from {oldA} to {newA}, b from {oldB} to {newB}. Error {error}.",
      far: "Step {i}: the descent has left the map, and the error keeps growing.",
    },
  },
  steps: { run, interval: 1500 },
  mount(root, context) {
    const { store, stepper, signal, t: text, locale } = context, write = writer(locale);
    let map: Sheet;
    const drawings = pair(context, root, (height) => (map = createMap(context, "degrees", height, (sheet) => drawTrail(sheet, Array.from({ length: stepper.index + 1 }, (_, i) => pointOf(stepper.at(i)!))))), (height) => createDays(context, height, () => stepper.current), [250, 314]);
    const { a: across, b: up } = MAPS.degrees;
    const put = (to: Point) => store.set({ a: between(snap(to.x, 0.1), across.min, across.max), b: between(snap(to.y, 1), up.min, up.max) });
    dragPoint(map!.canvas, map!.plot, {
      grab(at, touch) {
        const { a, b } = store.get(), unit = map.unit();
        return Math.hypot((at.x - a) * unit.x, (at.y - b) * unit.y) <= (touch ? 32 : 16) ? {} : null;
      },
      from: () => pointOf(store.get()),
      move: (_, to) => put(to),
      place: put,
    }, signal);
    const slider = createSlider(context, "rate", { label: text("rate"), min: 0.0001, max: 0.001, step: 0.00005 });
    const figures = element("p", "figures"), last = element("span", "total");
    figures.append(last);
    root.append(beside("knobs", slider.element), figures);
    return () => {
      const end = ending(store.get());
      drawings.redraw();
      slider.update();
      last.textContent = end < 1e6 ? text("last", { error: write.plain(end) }) : text("lost");
    };
  },
  say({ store, stepper, t: text, locale, number }) {
    const { i, a, b } = stepper.current, old = stepper.at(stepper.index - 1), write = writer(locale), error = write.plain(errorOf(degrees, y, { a, b }));
    if (!old) return text("begin", { a, b, error });
    if (Math.abs(a) > 100) return text("far", { i });
    const from = { oldA: write.plain(old.a, 3), oldB: write.plain(old.b, 3) };
    if (i > old.i + 1) return text("jump", { ...from, from: old.i, i, newA: write.plain(a, 3), newB: write.plain(b, 3), error });
    const { slopeA, slopeB } = slopes(degrees, y, old.a, old.b);
    return text("say", { ...from, i, rate: number(store.get().rate, 5), slopeA: write.plain(slopeA, 1), slopeB: write.plain(slopeB, 1), afterA: write.after(slopeA, 1), afterB: write.after(slopeB, 1), a: write.result(a, 3), b: write.result(b, 3), error });
  },
  goals: { valley: (state) => ending(state) < 34 },
});
