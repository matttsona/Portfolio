// A bell with two knobs over the flippers of 151 penguins: how plausible does it make them?
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { bellAt, fit, FLIPPERS } from "../../samples";
import { tall } from "../../view";

const FROM = 166, TO = 214, WIDE = 3;
const COLUMNS = Array.from({ length: (TO - FROM) / WIDE }, (_, i) => FROM + i * WIDE).map((from) => ({ from, count: FLIPPERS.filter((x) => x >= from && x < from + WIDE).length }));

export default defineDemo({
  initial: { center: 184, spread: 9 },
  text: {
    it: { center: "Centro", spread: "Larghezza", x: "lunghezza della pinna, mm", y: "pinguini", say: "Campana con centro {center} e larghezza {spread}. Log-verosimiglianza media: {fit}." },
    en: { center: "Centre", spread: "Width", x: "length of the flipper, mm", y: "penguins", say: "Bell with centre {center} and width {spread}. Mean log-likelihood: {fit}." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: FROM, max: TO, step: 10, label: t("x") }, y: { min: 0, max: 46, step: 10, label: t("y") },
      padding: { top: 26, right: 14, bottom: 38, left: 38 }, height: () => tall(context, 330),
      paint(plot) {
        const { center, spread } = store.get();
        plot.axes();
        for (const { from, count } of COLUMNS) if (count) plot.region({ x0: from, x1: from + WIDE, y0: 0, y1: count }, { level: 0.25 });
        plot.line(COLUMNS.flatMap(({ from, count }) => [{ x: from, y: count }, { x: from + WIDE, y: count }]), { thin: true });
        plot.line(Array.from({ length: 193 }, (_, i) => FROM + i / 4).map((x) => ({ x, y: bellAt(x, center, spread) * FLIPPERS.length * WIDE })));
      },
    }, context);
    const sliders = [
      createSlider(context, "center", { label: t("center"), min: 180, max: 200, show: (n) => `${n} mm` }),
      createSlider(context, "spread", { label: t("spread"), min: 4, max: 12, step: 0.5, show: (n) => `${number(n)} mm` }),
    ];
    root.append(...sliders.map(({ element }) => element), canvas);
    return () => {
      for (const slider of sliders) slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { center, spread } = store.get();
    return t("say", { center, spread: number(spread), fit: number(fit(center, spread), 3) });
  },
  goals: { fit: ({ center, spread }) => center === 190 && spread === 6.5 },
});
