// The map of the answers: what the method would say in every point of the plane, with few neighbours or with many.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { nearest, vote } from "../../model";
import { KNOWN, KS, LABELS, UNITS, validate } from "../../penguins";
import { createField, createSpeciesKey, drawPenguins, figures, MANY, share, words } from "../../view";

const WIDE = 64, TALL = 32, MOST = Math.max(...KS), scaled = KNOWN.map(UNITS.scale);
const size = { x: (MANY.x.max - MANY.x.min) / WIDE, y: (MANY.y.max - MANY.y.min) / TALL };
/** For each square of the map, the species of its nearest penguins, in order. (Numbers sort much faster than objects.) */
let orders: string[] | undefined;
const orderAt = (x: number, y: number) => {
  const p = UNITS.scale({ x, y }), keys = Float64Array.from(scaled, (q, i) => Math.round(((p.x - q.x) ** 2 + (p.y - q.y) ** 2) * 1e8) * 512 + i).sort();
  return Array.from(keys.subarray(0, MOST), (key) => LABELS[key % 512]).join("");
};
const map = () => (orders ??= Array.from({ length: WIDE * TALL }, (_, i) => orderAt(MANY.x.min + ((i % WIDE) + 0.5) * size.x, MANY.y.min + (Math.floor(i / WIDE) + 0.5) * size.y)));
function leader(order: string, k: number): string {
  const count: Record<string, number> = { A: 0, C: 0, G: 0 };
  for (let i = 0; i < k; i++) count[order[i]]++;
  const most = Math.max(count.A, count.C, count.G);
  for (const species of order) if (count[species] === most) return species;
  return order[0];
}
const LEVEL: Record<string, number> = { A: 0, C: 0.07, G: 0.2 };
let errors: { validation: number[]; learnt: number[] } | undefined;
export const judge = () => (errors ??= {
  validation: validate("scale"),
  learnt: KS.map((k) => scaled.filter((p, i) => vote(nearest(scaled, p, k).map((q) => LABELS[q.i])) !== LABELS[i]).length),
});

export default defineDemo({
  initial: { notch: 1 },
  text: {
    it: { ...words.it, slider: "Quanti vicini, da 1 a 151", learnt: "sui pinguini tenuti: {n}", validation: "in validazione: {n}", say: "k = {k}: {learnt} errori sui 274 pinguini tenuti, {validation} in validazione incrociata." },
    en: { ...words.en, slider: "How many neighbours, 1 to 151", learnt: "on the penguins kept: {n}", validation: "in validation: {n}", say: "k = {k}: {learnt} errors on the 274 penguins kept, {validation} in cross-validation." },
  },
  mount(root, context) {
    const { store, t } = context, line = figures([]);
    const { canvas, plot } = createField(context, {
      box: MANY, height: () => share(context, 270),
      paint(plot) {
        const k = KS[store.get().notch - 1], cells = map().map((order) => leader(order, k));
        for (let row = 0; row < TALL; row++) {
          for (let from = 0, to = 1; from < WIDE; from = to++) {
            while (to < WIDE && cells[row * WIDE + to] === cells[row * WIDE + from]) to++;
            const level = LEVEL[cells[row * WIDE + from]];
            if (level) plot.region({ x0: MANY.x.min + from * size.x, x1: MANY.x.min + to * size.x, y0: MANY.y.min + row * size.y, y1: MANY.y.min + (row + 1) * size.y }, { level });
          }
        }
        drawPenguins(plot, KNOWN, 6);
      },
    });
    const slider = createSlider(context, "notch", { label: t("slider"), min: 1, max: KS.length, show: (notch) => String(KS[notch - 1]) });
    root.append(canvas, createSpeciesKey(context, false), line, slider.element);
    return () => {
      const at = store.get().notch - 1;
      slider.update();
      figures([t("learnt", { n: judge().learnt[at] }), t("validation", { n: judge().validation[at] })], line);
      plot.redraw();
    };
  },
  say({ store, t }) {
    const at = store.get().notch - 1;
    return t("say", { k: KS[at], learnt: judge().learnt[at], validation: judge().validation[at] });
  },
  goals: { flat: ({ notch }) => judge().validation[notch - 1] > 40 },
});
