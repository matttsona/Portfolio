// The code's own demo: numbers on a line, and the group that spreads from one to the next.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { dbscan, neighbours } from "../../model";
import { share } from "../../view";

const VALUES = [1, 2, 2.6, 3, 8, 8.5, 9, 20];
export type Step = { p: number; group: number[]; near: number[] };
export function* walk({ values, radius, least }: { values: number[]; radius: number; least: number }): Generator<Step> {
  const near = neighbours(values, radius);
  let last = values.map(() => -1);
  yield { p: -1, group: last, near: [] };
  for (const { p, group } of dbscan(near, least)) {
    last = group.map((g, i) => (g < 0 && near[p].length >= least && near[p].includes(i) ? group[p] : g));
    yield { p, group: last, near: near[p] };
  }
  yield { p: -1, group: last, near: [] };
}

export default defineDemo({
  initial: { values: VALUES, radius: 1, least: 3 },
  text: {
    it: { start: "Numeri: {values}. Nessuno ha ancora un gruppo.", core: "{v}: entro {radius} i numeri sono {n}, lui compreso. Bastano: entrano tutti nel gruppo {g}.", border: "{v}: entro {radius} i numeri sono {n}, lui compreso. Non bastano: resta nel gruppo {g}, ma non porta nessuno.", end: "Gruppi: {groups}. Isolati: {alone}.", none: "nessuno" },
    en: { start: "Numbers: {values}. None has a group yet.", core: "{v}: within {radius} there are {n} numbers, itself included. Enough: they all join group {g}.", border: "{v}: within {radius} there are {n} numbers, itself included. Not enough: it stays in group {g}, but brings nobody.", end: "Groups: {groups}. Alone: {alone}.", none: "none" },
  },
  steps: { run: walk, interval: 1000 },
  mount(root, context) {
    const { store, stepper, number } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const range = () => {
      const { values, radius } = store.get(), min = Math.min(...values) - Math.min(radius, 10), max = Math.max(...values) + Math.min(radius, 10), size = max - min;
      return { min, max, step: size > 60 ? 20 : size > 30 ? 10 : size > 12 ? 5 : 1 };
    };
    const plot = createPlot(canvas, {
      x: range, y: { min: 0, max: 1, step: 0 }, height: () => share(context, 330, 130, 170), padding: { top: 8, left: 14, right: 14 },
      paint(plot) {
        const { values, radius } = store.get(), { p, group } = stepper.current;
        plot.axes();
        if (p >= 0) plot.region({ x0: values[p] - radius, x1: values[p] + radius, y0: 0.2, y1: 0.55 }, { level: 0.125 });
        const at = (i: number) => ({ x: values[i], y: 0.38 }), all = values.map((_, i) => i), alone = all.filter((i) => group[i] < 0);
        if (alone.length) plot.points(alone.map(at), { shape: "cross", size: 7, quiet: true });
        const marks = ["disc", "triangle", "square"] as const;
        for (let g = 0; g <= Math.max(...group); g++) plot.points(all.filter((i) => group[i] === g).map(at), { shape: marks[g % 3], size: 9 });
        if (p >= 0) {
          plot.highlight(at(p), 9);
          plot.text(number(values[p]), { x: values[p], y: 0.72 }, { align: "center" });
        }
      },
    }, context);
    root.append(canvas);
    return () => plot.redraw();
  },
  say({ store, stepper, t, number, locale }) {
    const { values, radius, least } = store.get(), { p, group, near } = stepper.current, list = (some: number[]) => some.map((v) => number(v)).join(locale === "it" ? "; " : ", ");
    if (p >= 0) return t(near.length >= least ? "core" : "border", { v: number(values[p]), radius: number(radius), n: near.length, g: group[p] + 1 });
    if (group.every((g) => g < 0) && stepper.index === 0) return t("start", { values: list(values) });
    const groups = Array.from({ length: Math.max(...group) + 1 }, (_, g) => `[${list(values.filter((_, i) => group[i] === g))}]`), alone = values.filter((_, i) => group[i] < 0);
    return t("end", { groups: groups.join(", ") || t("none"), alone: alone.length ? list(alone) : t("none") });
  },
});
