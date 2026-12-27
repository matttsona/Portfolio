// How much of the answer to take from the tree and how much from the line: the error on the days seen, on the same days
// while they were set aside, and on the new ones.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { bestShare } from "../../model";
import { ASIDE, errorWith, FRESH, NEW, OWN, SEEN_TRUTH } from "../../samples";
import { drawing, tall } from "../../view";

const shares = Array.from({ length: 21 }, (_, i) => i / 20);
const KINDS = [["own", OWN, SEEN_TRUTH], ["aside", ASIDE, SEEN_TRUTH], ["fresh", FRESH, NEW]] as const;
const curves = KINDS.map(([kind, lists, truth]) => ({ kind, points: shares.map((x) => ({ x, y: errorWith(lists, truth, x) })), best: bestShare([...lists[0]], [...lists[1]], [...truth]).share }));
const [own, aside, fresh] = curves;
const at = (curve: (typeof curves)[0], share: number) => curve.points[Math.round(20 * share)].y;

export default defineDemo({
  initial: { share: 0.5 },
  text: {
    it: { share: "Peso dell’albero", x: "peso dell’albero", y: "errore, migliaia di bici", own: "già visti", aside: "messi da parte", fresh: "nuovi", say: "Albero {share}, retta {rest}. Errore sui giorni già visti: {own}; quando erano messi da parte: {aside}; sui nuovi: {fresh}." },
    en: { share: "Weight of the tree", x: "weight of the tree", y: "error, thousands of bikes", own: "seen", aside: "set aside", fresh: "new", say: "Tree {share}, line {rest}. Error on the days already seen: {own}; when they were set aside: {aside}; on the new ones: {fresh}." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: 0, max: 1, step: 0.25, label: t("x") }, y: { min: 0, max: 5, step: 1, label: t("y") }, padding: { top: 24, right: 14, bottom: 38, left: 24 }, height: () => tall(context, 250, 200, 330),
      paint(plot) {
        const { share } = store.get();
        plot.axes();
        plot.line([{ x: share, y: 0 }, { x: share, y: 5 }], { thin: true });
        for (const { kind, points, best } of curves) {
          plot.line(points, { dashed: kind === "own", thin: kind === "fresh" });
          plot.points(points.filter(({ x }) => x === best), { shape: "ring", size: 11 });
          plot.points([{ x: share, y: at({ kind, points, best } as (typeof curves)[0], share) }], { size: 8 });
        }
        plot.text(t("own"), { x: 0.9, y: at(own, 0.9) }, { dy: 18, align: "right" });
        plot.text(t("aside"), { x: 0.25, y: at(aside, 0.25) }, { dy: -10 });
        plot.text(t("fresh"), { x: 0.9, y: at(fresh, 0.9) }, { dy: 18 });
      },
    }, context);
    const slider = createSlider(context, "share", { label: t("share"), min: 0, max: 1, step: 0.05, show: (value) => number(value) });
    root.append(canvas, slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const share = Number(store.get().share.toFixed(2));
    return t("say", { share, rest: Number((1 - share).toFixed(2)), own: at(own, share), aside: at(aside, share), fresh: at(fresh, share) });
  },
  // (The lowest point and the next one along read the same: both are right.)
  goals: { chosen: ({ share }) => share > aside.best - 0.01 && share < aside.best + 0.06 },
});
