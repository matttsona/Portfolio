// Four points that in space are all 1 from each other, to be laid on a sheet: the six distances can never all be right,
// and the reader chooses which to get wrong.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { pair } from "@/scripts/learn/kit/plane";
import { PAIRS, sixOf } from "../../samples";
import { chartOf, tall } from "../../view";

const NAMES = ["A", "B", "C", "D"] as const, REACH = 1, STEP = 0.02, RING = 22;
type Name = (typeof NAMES)[number];
const START = { ax: -0.5, ay: 0, bx: 0.5, by: 0, cx: 0, cy: 0.86, dx: 0, dy: 0.28, moved: "D" as string };
type State = typeof START;
const placesOf = (state: Readonly<State>) => [[state.ax, state.ay], [state.bx, state.by], [state.cx, state.cy], [state.dx, state.dy]];
const onSheet = (value: number) => Math.round(Math.max(-REACH, Math.min(REACH, value)) / STEP) * STEP;
const keys = (name: string) => [`${name.toLowerCase()}x`, `${name.toLowerCase()}y`] as ["dx", "dy"];
const worst = (long: readonly number[]) => long.reduce((most, value, i) => (Math.abs(value - 1) > Math.abs(long[most] - 1) ? i : most), 0);

export default defineDemo({
  initial: START,
  text: {
    it: { moved: "Quale sposti", across: "↔", up: "↕", say: "Giuste, a meno del 5%: {right} distanze su 6. La più sbagliata è {pair}: {long} invece di 1.", all: "Distanze" },
    en: { moved: "Which one you move", across: "↔", up: "↕", say: "Right, within 5%: {right} distances out of 6. The worst is {pair}: {long} instead of 1.", all: "Distances" },
  },
  mount(root, context) {
    const { store, t, number, signal } = context;
    const sheet = [pair([-REACH, -REACH]), pair([REACH, REACH])];
    const chart = chartOf(context, {
      height: () => tall(context, 260, 220, 340, 306), points: () => sheet,
      paint({ plot, write }) {
        const places = placesOf(store.get()), long = sixOf(places);
        // (From the edge of one ring to the edge of the other: a line through a letter would hide it.)
        const edge = RING / 2 / plot.distanceX(0, 1), short = (p: number[], q: number[], far: number) => pair(p.map((value, axis) => value + ((q[axis] - value) * edge) / far));
        PAIRS.forEach(([i, j], k) => long[k] > 2 * edge && plot.line([short(places[i], places[j], long[k]), short(places[j], places[i], long[k])], { thin: Math.abs(long[k] - 1) <= 0.05, dashed: Math.abs(long[k] - 1) > 0.05 }));
        PAIRS.forEach(([i, j], k) => long[k] > 0.3 && plot.text(number(long[k], 2), pair([0, 1].map((axis) => (places[i][axis] * 0.58 + places[j][axis] * 0.42))), { dy: 4 }));
        plot.points(places.map(pair), { shape: "ring", size: RING, packed: true });
        write(NAMES, places.map(pair));
      },
    });
    dragPoint(chart.canvas, chart.plot, {
      grab(at, touch) {
        const places = placesOf(store.get()), far = places.map(([x, y]) => Math.hypot(at.x - x, at.y - y)), i = far.indexOf(Math.min(...far));
        return far[i] < (touch ? 0.25 : 0.14) ? { name: NAMES[i] } : null;
      },
      from: ({ name }: { name: Name }) => {
        const [x, y] = keys(name), state = store.get();
        return { x: state[x], y: state[y] };
      },
      move({ name }, to) {
        const [x, y] = keys(name);
        store.set({ [x]: onSheet(to.x), [y]: onSheet(to.y), moved: name });
      },
    }, signal);
    const choice = createChoice(context, "moved", { label: t("moved"), options: NAMES.map((value) => ({ value, text: value })) });
    // (Two sliders for each point: only those of the chosen one are shown.)
    const sliders = NAMES.map((name) => keys(name).map((key, axis) => createSlider(context, key, { label: `${name} ${t(axis ? "up" : "across")}`, min: -REACH, max: REACH, step: STEP, show: (value) => number(value, 2) })));
    root.append(chart.canvas, choice.element, ...sliders.flat().map(({ element }) => element));
    return () => {
      choice.update();
      sliders.forEach((both, i) => both.forEach(({ element, update }) => {
        element.hidden = NAMES[i] !== store.get().moved;
        update();
      }));
      chart.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const long = sixOf(placesOf(store.get())), k = worst(long), [i, j] = PAIRS[k];
    return t("say", { right: long.filter((value) => Math.abs(value - 1) <= 0.05).length, pair: NAMES[i] + NAMES[j], long: number(long[k], 2) });
  },
  goals: {
    five: (state) => sixOf(placesOf(state)).filter((value) => Math.abs(value - 1) <= 0.05).length === 5,
    fair: (state) => sixOf(placesOf(state)).every((value) => Math.abs(value - 1) <= 0.2),
  },
});
