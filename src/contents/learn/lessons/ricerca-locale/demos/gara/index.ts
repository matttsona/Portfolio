// The three methods with the same number of tries, many draws each: how much longer than the shortest trip they end.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import file from "../../data/race.json" with { type: "json" };
import { MAPS } from "../../samples";
import { element, isWide } from "../../view";

const RACES = { quick: { best: MAPS.few.best, ...file.quick }, calm: { best: MAPS.few.best, ...file.calm }, many: { best: MAPS.many.best, ...file.many } };
type Name = keyof typeof RACES;
const ROWS = ["restarts", "annealing", "genetic"] as const;
/** One bar for every per cent, up to 30. */
const MOST = 30;
const over = (length: number, best: number) => (100 * (length - best)) / best;
const middle = (all: readonly number[]) => {
  const sorted = [...all].sort((a, b) => a - b), half = sorted.length / 2;
  return (sorted[Math.ceil(half) - 1] + sorted[Math.floor(half)]) / 2;
};

export default defineDemo({
  initial: { race: "quick" },
  text: {
    it: {
      race: "Città e prove", quick: "20 e 2000", calm: "20 e 10.000", many: "110 e 1 milione", quickShort: "20, 2000", calmShort: "20, 10.000", manyShort: "110, 1 milione", across: "oltre il giro migliore, %", restarts: "Discese ripetute", annealing: "Ricottura", genetic: "Genetico", middle: "metà entro {n}%",
      say: "Quante volte arrivano al giro più corto: discese {restarts}, ricottura {annealing}, genetico {genetic}, su {draws} sorteggi.", none: "In {draws} sorteggi il giro più corto non lo trova nessuno. Quello di mezzo misura {restarts} km con le discese, {annealing} con la ricottura, {genetic} con il genetico. Il migliore è {best}.",
    },
    en: {
      race: "Cities and tries", quick: "20 and 2,000", calm: "20 and 10,000", many: "110 and 1 million", quickShort: "20, 2,000", calmShort: "20, 10,000", manyShort: "110, 1 million", across: "over the best trip, %", restarts: "Repeated descents", annealing: "Annealing", genetic: "Genetic", middle: "half within {n}%",
      say: "How often they reach the shortest trip: descents {restarts}, annealing {annealing}, genetic {genetic}, out of {draws} draws.", none: "In {draws} draws none finds the shortest trip. The middle one is {restarts} km for the descents, {annealing} for annealing, {genetic} for the genetic algorithm. The best is {best}.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = element("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: -0.5, max: MOST + 0.5, step: 10, label: t("across") }, y: { min: 0, max: 3, step: 0 }, height: () => (isWide() ? 300 : 262), padding: { left: 8, right: 8, top: 6 },
      paint(plot) {
        const race = RACES[store.get().race as Name];
        plot.axes();
        ROWS.forEach((name, i) => {
          const floor = 2 - i, all = race[name].map((length) => over(length, race.best)), bars = new Map<number, number>();
          for (const far of all) bars.set(Math.min(MOST, Math.floor(far)), (bars.get(Math.min(MOST, Math.floor(far))) ?? 0) + 1);
          plot.line([{ x: -0.5, y: floor }, { x: MOST + 0.5, y: floor }], { thin: true });
          for (const [far, k] of bars) plot.region({ x0: far - 0.4, x1: far + 0.4, y0: floor, y1: floor + (0.86 * k) / all.length }, { level: 1 });
          plot.text(t(name), { x: MOST, y: floor + 0.72 }, { align: "right" });
          plot.text(t("middle", { n: number(middle(all), 1) }), { x: MOST, y: floor + 0.72 }, { align: "right", dy: 16 });
        });
      },
    }, context);
    const race = createChoice(context, "race", { label: t("race"), options: (["quick", "calm", "many"] as const).map((value) => ({ value, text: t(isWide() ? value : `${value}Short`) })) });
    race.element.classList.add("local-race");
    root.append(canvas, race.element);
    return () => {
      race.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const race = RACES[store.get().race as Name], draws = race.restarts.length, hits = ROWS.map((name) => race[name].filter((length) => length === race.best).length);
    if (hits.some(Boolean)) return t("say", { draws, ...Object.fromEntries(ROWS.map((name, i) => [name, hits[i]])) });
    return t("none", { draws, best: race.best, ...Object.fromEntries(ROWS.map((name) => [name, Math.round(middle(race[name]))])) });
  },
});
