// The marks of many points: piled, packed, some of them quiet, on a canvas as tall as they need; and a choice.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { pile } from "@/scripts/learn/kit/swarm";

const sets: Record<string, number[]> = { few: [1, 2, 3], many: [2, 2, 2, 2, 2, 2] };

export default defineDemo({
  initial: { set: "few" },
  text: { it: { set: "Dati", few: "Pochi", many: "Molti", say: "Alti {rows}" }, en: { set: "Data", few: "Few", many: "Many", say: "{rows} high" } },
  mount(root, context) {
    const { store, t } = context;
    const canvas = document.createElement("canvas");
    const rows = () => pile(sets[store.get().set], 0.5);
    const top = () => Math.max(...rows()) + 1;
    const plot = createPlot(canvas, {
      x: { min: 0, max: 4 },
      y: () => ({ min: 0, max: top() + 1, step: 0 }),
      height: () => 80 + 12 * top(),
      paint(plot) {
        const at = rows().map((row, i) => ({ x: sets[store.get().set][i], y: row + 1 }));
        plot.axes();
        plot.line([{ x: 0, y: 1 }, { x: 4, y: 1 }], { thin: true });
        plot.points(at.slice(1), { size: 6, packed: true, quiet: true, shape: "frame" });
        plot.points(at.slice(0, 1), { size: 6, packed: true });
        plot.highlight(at[0], 7);
      },
    }, context);
    const choice = createChoice(context, "set", { label: t("set"), options: [{ value: "few", text: t("few") }, { value: "many", text: t("many") }] });
    root.append(canvas, choice.element);
    return () => {
      choice.update();
      plot.redraw();
    };
  },
  say: ({ store, t }) => t("say", { rows: Math.max(...pile(sets[store.get().set], 0.5)) + 1 }),
});
