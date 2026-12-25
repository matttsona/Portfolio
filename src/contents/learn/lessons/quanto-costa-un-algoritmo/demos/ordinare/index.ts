// The same weights put in order in two ways, a comparison each at every step: the two rows, the two numbers that each
// is comparing, and the counts.
import { createChoice } from "@/scripts/learn/kit/controls";
import { type DemoContext, defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { list } from "../../model";
import { arranged, type Order, race, type Runner } from "../../samples";
import { element, tall } from "../../view";

type Who = "insertion" | "merging";

/** One of the two: its name with the count, and its row of columns. */
function createRow(context: DemoContext<{ list: number[]; order: string }, Record<Who, Runner>, Who | "none">, who: Who) {
  const { stepper, t } = context, title = element("p", "runner"), canvas = document.createElement("canvas"), box = element("div");
  canvas.setAttribute("aria-hidden", "true");
  const now = () => stepper.current[who];
  const plot = createPlot(canvas, {
    x: () => ({ min: 0, max: now().row.length, step: 0 }), y: () => ({ min: -0.06 * Math.max(...now().row, 1), max: Math.max(...now().row, 1), step: 0 }),
    padding: { top: 6, right: 0, bottom: 2, left: 0 }, height: () => Math.floor(tall(context, 270, 180, 260) / 2),
    paint(plot) {
      const { row, now: pair, ends, done } = now();
      row.forEach((value, i) => {
        const x0 = i + 0.12, x1 = i + 0.88;
        plot.region({ x0, x1, y0: 0, y1: value }, { level: pair.includes(i) ? 1 : i < done ? 0.375 : 0.0625 });
        plot.line([{ x: x0, y: 0 }, { x: x0, y: value }, { x: x1, y: value }, { x: x1, y: 0 }], { thin: true });
      });
      // The groups already in order, each with its line under.
      ends.forEach((end, k) => plot.line([{ x: (ends[k - 1] ?? 0) + 0.12, y: -0.05 * Math.max(...row) }, { x: end - 0.12, y: -0.05 * Math.max(...row) }]));
    },
  }, context);
  box.append(title, canvas);
  return {
    box,
    update() {
      title.textContent = t(who, { count: now().count });
      plot.redraw();
    },
  };
}

export default defineDemo({
  initial: { list, order: "file" },
  text: {
    it: {
      order: "Ordine di partenza", file: "Com’è", up: "Già in ordine", down: "Al contrario", insertion: "Per inserimento: {count}", merging: "Per fusione: {count}", none: "",
      both: "Confronto {count}. Per inserimento: {a} e {b}. Per fusione: {c} e {d}.", onlyInsertion: "Per fusione ha finito con {merging} confronti. Per inserimento è al {count}: {a} e {b}.",
      onlyMerging: "Per inserimento ha finito con {insertion} confronti. Per fusione è al {count}: {c} e {d}.", end: "Tutti in ordine. Confronti per inserimento: {insertion}. Per fusione: {merging}.",
    },
    en: {
      order: "Starting order", file: "As it is", up: "Already in order", down: "Backwards", insertion: "By insertion: {count}", merging: "By merging: {count}", none: "",
      both: "Comparison {count}. By insertion: {a} and {b}. By merging: {c} and {d}.", onlyInsertion: "Merging has finished with {merging} comparisons. Insertion is at number {count}: {a} and {b}.",
      onlyMerging: "Insertion has finished with {insertion} comparisons. Merging is at number {count}: {c} and {d}.", end: "All in order. Comparisons by insertion: {insertion}. By merging: {merging}.",
    },
  },
  steps: {
    *run({ list, order }) {
      yield* race(arranged(list, order as Order));
    },
    interval: 700,
  },
  mount(root, context) {
    const { t } = context;
    const order = createChoice(context, "order", { label: t("order"), options: (["file", "up", "down"] as const).map((value) => ({ value, text: t(value) })) });
    const rows = [createRow(context as never, "insertion"), createRow(context as never, "merging")], desk = element("div", "runners");
    desk.append(...rows.map(({ box }) => box));
    root.append(order.element, desk);
    return () => {
      order.update();
      for (const row of rows) row.update();
    };
  },
  say({ stepper, t }) {
    const { insertion, merging } = stepper.current, [a, b] = insertion.now.map((i) => insertion.row[i]), [c, d] = merging.now.map((i) => merging.row[i]);
    const counts = { insertion: insertion.count, merging: merging.count, count: Math.max(insertion.count, merging.count), a, b, c, d };
    return t(a === undefined ? (c === undefined ? "end" : "onlyMerging") : c === undefined ? "onlyInsertion" : "both", counts);
  },
  goals: {
    fewer: ({ list, order }) => {
      const { insertion, merging } = [...race(arranged(list, order as Order))].at(-1)!;
      return insertion.count < merging.count;
    },
  },
});
