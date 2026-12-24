// One flipper: how high each bell is there, and so how much the penguin belongs to each.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { shares } from "../../model";
import { createBars, heightOf, isWide, share, TWO } from "../../view";

export const shareOf = (flipper: number) => shares([flipper], TWO)[0][0];

export default defineDemo({
  initial: { flipper: 195 },
  text: {
    it: { axis: "pinna, mm", slider: "Pinna del pinguino, mm", say: "Con una pinna di {flipper} mm: prima campana (linea intera) {first}%, seconda (tratteggiata) {second}%." },
    en: { axis: "flipper, mm", slider: "The penguin’s flipper, mm", say: "With a flipper of {flipper} mm: first bell (solid line) {first}%, second (dashed) {second}%." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createBars(context, { bells: () => TWO, label: t("axis"), height: () => share(context, isWide() ? 210 : 230, 180, 340), more(plot) {
      const x = store.get().flipper, heights = TWO.map((one) => heightOf(x, [one]));
      plot.line([{ x, y: 0 }, { x, y: Math.max(...heights) }]);
      plot.points([{ x, y: heights[0] }], { shape: "disc", size: 11 });
      plot.points([{ x, y: heights[1] }], { shape: "ring", size: 11 });
    } });
    const slider = createSlider(context, "flipper", { label: t("slider"), min: 172, max: 231 });
    root.append(canvas, slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const { flipper } = store.get(), first = Math.round(100 * shareOf(flipper));
    return t("say", { flipper, first, second: 100 - first });
  },
  goals: { half: ({ flipper }) => Math.abs(shareOf(flipper) - 0.5) < 0.1 },
});
