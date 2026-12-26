// The lasso on twenty draws of the days: which columns it keeps, each time.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { DRAWS, kept } from "../../samples";
import { drawing, NAMES, tall } from "../../view";

const known = new Map<string, boolean[][]>();
function rowsOf(days: string): boolean[][] {
  let rows = known.get(days);
  if (!rows) known.set(days, (rows = kept(Number(days))));
  return rows;
}
const timesOf = (rows: boolean[][]) => rows[0].map((_, j) => rows.filter((row) => row[j]).length);

export default defineDemo({
  initial: { days: "30" },
  text: {
    it: { days: "Giorni in ogni estrazione", draws: "20 estrazioni", times: "volte", say: "Insiemi di colonne diversi in 20 estrazioni: {sets}. Colonne tenute tutte e 20 le volte: {always}.", none: "nessuna" },
    en: { days: "Days in each draw", draws: "20 draws", times: "times", say: "Different sets of columns in 20 draws: {sets}. Columns kept all 20 times: {always}.", none: "none" },
  },
  mount(root, context) {
    const { store, t, locale } = context, canvas = drawing(), names = NAMES[locale], size = names.length;
    const plot = createPlot(canvas, {
      x: { min: 0, max: DRAWS, step: 0 }, y: { min: 0, max: size, step: 0 }, padding: { top: 22, right: 26, bottom: 4, left: 102 }, height: () => tall(context, 260, 300, 340),
      paint(plot) {
        const rows = rowsOf(store.get().days), times = timesOf(rows);
        plot.text(t("draws"), { x: 0, y: size }, { align: "left", dy: -8 });
        plot.text(t("times"), { x: DRAWS, y: size }, { align: "center", dy: -8 });
        names.forEach((name, j) => {
          const y = size - j - 1;
          plot.line([{ x: 0, y: y + 0.5 }, { x: DRAWS, y: y + 0.5 }], { thin: true });
          rows.forEach((row, i) => row[j] && plot.region({ x0: i + 0.1, x1: i + 0.9, y0: y + 0.14, y1: y + 0.86 }, { level: times[j] === DRAWS ? 1 : 0.5 }));
          plot.text(name, { x: 0, y: y + 0.5 }, { align: "right", dy: 4 });
          plot.text(String(times[j]), { x: DRAWS, y: y + 0.5 }, { align: "left", dy: 4 });
        });
      },
    }, context);
    const choice = createChoice(context, "days", { label: t("days"), options: ["30", "100", "200"].map((value) => ({ value, text: value })) });
    root.append(choice.element, canvas);
    return () => {
      choice.update();
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const rows = rowsOf(store.get().days), always = NAMES[locale].filter((_, j) => timesOf(rows)[j] === DRAWS);
    return t("say", { sets: new Set(rows.map((row) => row.join())).size, always: always.join(", ") || t("none") });
  },
  goals: { three: ({ days }) => timesOf(rowsOf(days)).filter((n) => n === DRAWS).length === 3 },
});
