// Ten points in a row, divided with two cuts: how much the groups agree with the true ones.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { adjusted, pairs, rand } from "../../model";
import { share } from "../../view";

export const TRUE = [1, 1, 1, 1, 2, 2, 2, 3, 3, 3];
type State = Readonly<{ first: number; second: number }>;
export const cutAt = ({ first, second }: State) => TRUE.map((_, i) => 1 + Number(i >= Math.min(first, second)) + Number(i >= Math.max(first, second)));
const MARKS = ["disc", "triangle", "square"] as const;

export default defineDemo({
  initial: { first: 3, second: 8 },
  text: {
    it: { truth: "gruppi veri", mine: "i tuoi gruppi", first: "Primo taglio dopo il punto", second: "Secondo taglio dopo il punto", say: "Coppie: {all}. D’accordo su {agree}, cioè {rand}%. Voto corretto: {score}." },
    en: { truth: "true groups", mine: "your groups", first: "First cut after point", second: "Second cut after point", say: "Pairs: {all}. They agree on {agree}, that is {rand}%. Adjusted score: {score}." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0.4, max: 10.6, step: 0 }, y: { min: 0, max: 3, step: 0 }, height: () => share(context, 330, 150, 170), padding: { top: 8, bottom: 8, left: 8, right: 8 },
      paint(plot) {
        const { first, second } = store.get(), draw = (groups: number[], y: number) => MARKS.forEach((shape, g) => {
          const own = groups.flatMap((mine, i) => (mine === g + 1 ? [{ x: i + 1, y }] : []));
          if (own.length) plot.points(own, { shape, size: 12 });
        });
        for (const cut of [first, second]) plot.line([{ x: cut + 0.5, y: 0.25 }, { x: cut + 0.5, y: 1 }], { dashed: true });
        plot.text(t("truth"), { x: 0.5, y: 2.55 }, { align: "left" });
        plot.text(t("mine"), { x: 0.5, y: 1.15 }, { align: "left" });
        draw(TRUE, 2.05);
        draw(cutAt(store.get()), 0.62);
      },
    }, context);
    const first = createSlider(context, "first", { label: t("first"), min: 0, max: 10 }), second = createSlider(context, "second", { label: t("second"), min: 0, max: 10 });
    root.append(canvas, first.element, second.element);
    return () => {
      first.update();
      second.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const mine = cutAt(store.get()), { all } = pairs(TRUE, mine), part = rand(TRUE, mine);
    return t("say", { all, agree: Math.round(part * all), rand: number(100 * part, 0), score: number(Number(adjusted(TRUE, mine).toFixed(2)) + 0) });
  },
  goals: { fooled: (state) => rand(TRUE, cutAt(state)) > 0.5 && adjusted(TRUE, cutAt(state)) < 0.12 },
});
