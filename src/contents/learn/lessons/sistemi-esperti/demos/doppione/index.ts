// Two sites say "rain", and the second may have copied the first: what the rule for two clues believes, and how often it
// really rains.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { combine } from "../../model";
import { believed, factorOf, SKY, twoSites } from "../../samples";

const ONE = factorOf(SKY.hit / SKY.alarm), PRIOR = SKY.rainy / SKY.days;
/** What the two clues come to, taken as two and taken as one, in days of rain out of 100. */
const TWO = 100 * believed(combine(ONE, ONE), PRIOR), SINGLE = 100 * believed(ONE, PRIOR);
const LINE = Array.from({ length: 21 }, (_, i) => ({ x: 5 * i, y: 100 * twoSites(5 * i).share }));

export default defineDemo({
  initial: { copied: 0 },
  text: {
    it: {
      x: "giorni in cui il secondo sito copia, %", y: "piove davvero, %", copied: "Copia", rule: "la regola: {share}%", one: "un sito solo: {share}%",
      say: "Su 1000 giorni i due siti dicono «pioggia» insieme {all} volte, e piove {rainy} volte: il {share}%. La regola che somma due indizi dice sempre {rule}%.",
    },
    en: {
      x: "days on which the second site copies, %", y: "it really rains, %", copied: "Copies", rule: "the rule: {share}%", one: "one site alone: {share}%",
      say: "Out of 1000 days both sites say “rain” {all} times, and it rains {rainy} times: {share}%. The rule that adds up two clues always says {rule}%.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const slider = createSlider(context, "copied", { label: t("copied"), min: 0, max: 100, step: 5, show: (value) => `${number(value)}%` });
    const plot = createPlot(canvas, {
      x: { min: 0, max: 100, step: 25, label: t("x") }, y: { min: 50, max: 100, step: 10, label: t("y") }, padding: { right: 14, bottom: 42 }, height: () => Math.max(210, Math.min(300, context.room() - 330)),
      paint(plot) {
        const { copied } = store.get(), y = 100 * twoSites(copied).share;
        plot.axes();
        plot.region({ x0: copied - 1.2, x1: copied + 1.2, y0: y, y1: TWO }, { level: 0.5 });
        plot.line([{ x: 0, y: TWO }, { x: 100, y: TWO }], { dashed: true });
        plot.line([{ x: 0, y: SINGLE }, { x: 100, y: SINGLE }], { dashed: true, thin: true });
        plot.line(LINE);
        plot.points([{ x: copied, y }], { size: 11 });
        plot.text(t("rule", { share: number(TWO, 0) }), { x: 100, y: TWO }, { align: "right", dy: -8 });
        plot.text(t("one", { share: number(SINGLE, 0) }), { x: 2, y: SINGLE }, { align: "left", dy: 17 });
      },
    }, context);
    root.append(canvas, slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { rainy, dry, share } = twoSites(store.get().copied);
    return t("say", { all: number(rainy + dry, 0), rainy: number(rainy, 0), share: number(100 * share, 1), rule: number(TWO, 1) });
  },
});
