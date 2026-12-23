// The code's own demo: the reader's days and settings, in the panel or here, and the stair they make.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { boost, depth, share, squares, table, trees, x, y, type Tree } from "../../model";
import { createDays, element, pointsOf, room, stairs, words } from "../../view";

interface State {
  x: number[];
  y: number[];
  share: number;
  trees: number;
  depth: number;
}
interface Step {
  start: number;
  /** The tree that has just been added. */
  h?: Tree;
  left: number;
}
function* run({ x, y, share, trees, depth }: Readonly<State>): Generator<Step> {
  for (const { start, row, F } of boost(table(x, y), trees, share, depth)) yield { start, h: row.at(-1), left: squares(y.map((value, i) => value - F[i])) };
}
/** Opened on the result; the reader can go back to the mean. */
const opened = new WeakSet<object>();
const same = (a: readonly number[], b: readonly number[]) => a.join() === b.join();

export default defineDemo({
  initial: { x, y, share, trees, depth } as State,
  text: {
    it: { ...words.it, count: "Alberi", say: "Alberi: {m}. Somma dei quadrati sui sei giorni: {left}.", start: "Nessun albero: la media, {start}. Somma dei quadrati: {left}." },
    en: { ...words.en, count: "Trees", say: "Trees: {m}. Sum of squares on the six days: {left}.", start: "No tree: the mean, {start}. Sum of squares: {left}." },
  },
  steps: { run, interval: 500 },
  mount(root, context) {
    const { store, stepper, t } = context;
    if (!opened.has(stepper)) {
      opened.add(stepper);
      stepper.seek(Infinity);
    }
    const chart = createDays(context, {
      height: () => room(context, 325, 1, 170),
      paint(plot) {
        const { x, y, share } = store.get(), row = Array.from({ length: stepper.index }, (_, i) => stepper.at(i + 1)!.h!);
        plot.line(stairs(stepper.current.start, row, share));
        plot.points(pointsOf(table(x, y)), { size: 10 });
      },
    });
    const sliders = [createSlider(context, "share", { label: t("share"), min: 0.05, max: 1, step: 0.05 }), createSlider(context, "trees", { label: t("count"), min: 1, max: 100 }), createSlider(context, "depth", { label: t("depth"), min: 1, max: 5 })];
    root.append(chart.canvas, element("div", "", ...sliders.map(({ element }) => element)));
    return () => {
      for (const slider of sliders) slider.update();
      chart.plot.redraw();
    };
  },
  say({ stepper, t }) {
    const { start, left } = stepper.current;
    return stepper.index ? t("say", { m: stepper.index, left }) : t("start", { start, left });
  },
  goals: {
    memory(state) {
      let last: Step | undefined;
      for (last of run(state));
      return same(state.x, x) && same(state.y, y) && last!.left < 1;
    },
  },
});
