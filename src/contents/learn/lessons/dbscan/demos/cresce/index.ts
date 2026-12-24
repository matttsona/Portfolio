// A group that spreads from circle to circle, until it finds nobody else.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dbscan } from "../../model";
import { FEW } from "../../shapes";
import { nearOf } from "../../space";
import { createField, drawCircle, drawGroups, share, SQUARE } from "../../view";

const RADIUS = 1.2, LEAST = 4, NEAR = nearOf(FEW, RADIUS);
export type Step = { p: number; group: number[]; waiting: number; done?: boolean };
export function* walk(): Generator<Step> {
  yield { p: -1, group: FEW.map(() => -1), waiting: 0 };
  let last = FEW.map(() => -1);
  for (const { p, group, queue } of dbscan(NEAR, LEAST)) {
    // (What this point's circle takes in is drawn with it.)
    const now = group.map((g, i) => (g < 0 && NEAR[p].length >= LEAST && NEAR[p].includes(i) ? group[p] : g));
    yield { p, group: now, waiting: queue.length + now.filter((g, i) => g >= 0 && group[i] < 0).length };
    last = now;
  }
  yield { p: -1, group: last, waiting: 0, done: true };
}

export default defineDemo({
  initial: {},
  text: {
    it: { start: "Nessuno ha ancora un gruppo. Raggio 1,2, almeno 4 punti nel cerchio.", core: "Gruppo {g}. Il punto {p} ha {n} punti nel cerchio: tutti nel gruppo. Ancora da guardare: {waiting}.", border: "Gruppo {g}. Il punto {p} ne ha solo {n}: è di bordo, resta nel gruppo ma non porta nessuno. Ancora da guardare: {waiting}.", done: "Finito. I gruppi sono {groups}, i punti isolati {alone}." },
    en: { start: "Nobody has a group yet. Radius 1.2, at least 4 points in the circle.", core: "Group {g}. Point {p} has {n} points in its circle: all into the group. Still to look at: {waiting}.", border: "Group {g}. Point {p} has only {n}: it is on the border, it stays in the group but brings nobody. Still to look at: {waiting}.", done: "Done. There are {groups} groups and {alone} points alone." },
  },
  steps: { run: walk, interval: 900 },
  mount(root, context) {
    const { stepper } = context;
    const { canvas, plot } = createField(context, { ...SQUARE, height: () => share(context, 200), paint(plot) {
      const { p, group } = stepper.current;
      if (p >= 0) drawCircle(plot, FEW[p], RADIUS, NEAR[p].length < LEAST);
      drawGroups(plot, FEW, group, 10);
      if (p >= 0) plot.highlight(FEW[p], 9);
    } });
    root.append(canvas);
    return () => plot.redraw();
  },
  say({ stepper, t }) {
    const { p, group, waiting, done } = stepper.current;
    if (done) return t("done", { groups: Math.max(...group) + 1, alone: group.filter((g) => g < 0).length });
    if (p < 0) return t("start");
    return t(NEAR[p].length >= LEAST ? "core" : "border", { g: group[p] + 1, p: p + 1, n: NEAR[p].length, waiting });
  },
});
