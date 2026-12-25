// Twelve tickets on three scales at once: what one very dear ticket does to the others.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { SCALE_NAMES } from "../../model";
import { DEAREST, scaled, withDearest } from "../../samples";
import { tall } from "../../view";

const EDGE = 3.6;

export default defineDemo({
  initial: { dearest: 2 },
  text: {
    it: { dearest: "Il biglietto più caro", minmax: "Minimo-massimo", standard: "Media e deviazione", quartiles: "Mediana e quartili", x: "valore sulla nuova scala", say: "Quanto è larga, sulla nuova scala, la metà centrale dei biglietti: minimo-massimo {minmax}, media e deviazione {standard}, mediana e quartili {quartiles}." },
    en: { dearest: "The dearest ticket", minmax: "Minimum-maximum", standard: "Mean and deviation", quartiles: "Median and quartiles", x: "value on the new scale", say: "How wide the middle half of the tickets is on the new scale: minimum-maximum {minmax}, mean and deviation {standard}, median and quartiles {quartiles}." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: -1, max: 4, step: 1, label: t("x") }, y: { min: 0, max: 3, step: 0 },
      padding: { top: 8, right: 14, bottom: 38, left: 14 }, height: () => tall(context, 260, 230, 320),
      paint(plot) {
        const values = withDearest(DEAREST[store.get().dearest]);
        plot.axes();
        SCALE_NAMES.forEach((name, i) => {
          const { values: now, low, high } = scaled(values, name), y = 2.35 - i;
          plot.region({ x0: low, x1: high, y0: y - 0.22, y1: y + 0.22 }, { level: 0.375 });
          plot.line([{ x: -1, y }, { x: 4, y }], { thin: true });
          plot.points(now.filter((x) => x <= EDGE).map((x) => ({ x, y })), { shape: "ring", size: 9 });
          plot.text(t(name), { x: -1, y: y + 0.4 }, { align: "left", dy: 4 });
          const last = now.at(-1)!;
          // Off the drawing: where it would be.
          if (last > EDGE) plot.text(`${number(last, 0)} →`, { x: 4, y: y + 0.4 }, { align: "right", dy: 4 });
        });
      },
    }, context);
    const slider = createSlider(context, "dearest", { label: t("dearest"), min: 0, max: DEAREST.length - 1, show: (i) => `£${number(DEAREST[i], 2)}` });
    root.append(slider.element, canvas);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const values = withDearest(DEAREST[store.get().dearest]);
    return t("say", Object.fromEntries(SCALE_NAMES.map((name) => {
      const { low, high } = scaled(values, name);
      return [name, number(high - low, 3)];
    })));
  },
  goals: {
    crushed: ({ dearest }) => {
      const { low, high } = scaled(withDearest(DEAREST[dearest]), "minmax");
      return high - low < 0.01;
    },
  },
});
