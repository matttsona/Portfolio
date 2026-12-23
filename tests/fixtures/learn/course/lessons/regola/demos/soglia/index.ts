// Something to try by hand: no steps.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";

const SHORT = [181, 184, 186, 188, 190, 193, 197, 204];
const LONG = [196, 207, 210, 213, 215, 218, 221, 226];
const mistakes = (t: number) => SHORT.filter((x) => x >= t).length + LONG.filter((x) => x < t).length;

export default defineDemo({
  initial: { t: 185 },
  text: {
    it: { short: "● specie A", long: "□ specie B", axis: "lunghezza, mm", slider: "Soglia t", say: "Con la soglia a {t} mm gli errori sono {n} su {all}." },
    en: { short: "● species A", long: "□ species B", axis: "length, mm", slider: "Threshold t", say: "With the threshold at {t} mm there are {n} mistakes out of {all}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const canvas = document.createElement("canvas"), key = document.createElement("p");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.height = "11rem";
    key.className = "demo-key";
    key.append(...(["short", "long"] as const).map((name) => Object.assign(document.createElement("span"), { textContent: t(name) })));
    const plot = createPlot(canvas, {
      x: { min: 175, max: 230, label: t("axis") },
      y: { min: 0, max: 3, step: 0 },
      padding: { left: 12 },
      paint(plot) {
        const { t } = store.get();
        plot.region({ x0: t });
        plot.axes();
        plot.points(SHORT.map((x) => ({ x, y: 1 })));
        plot.points(LONG.map((x) => ({ x, y: 2 })), { shape: "frame" });
        plot.line([{ x: t, y: 0 }, { x: t, y: 3 }], { symbol: "t" });
        plot.text("t", { x: t, y: 3 }, { symbol: "t", dy: -8 });
      },
    }, context);
    const slider = createSlider(context, "t", { label: t("slider"), min: 178, max: 228 });
    root.append(key, canvas, slider.element);
    plot.dragX({
      grab: (at, touch) => (plot.distanceX(at.x, store.get().t) < (touch ? 28 : 12) ? { x: store.get().t } : null),
      move: (_, x) => store.set({ t: Math.max(178, Math.min(228, Math.round(x))) }),
    });
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say: ({ store, t }) => t("say", { t: store.get().t, n: mistakes(store.get().t), all: SHORT.length + LONG.length }),
  goals: { best: ({ t }) => mistakes(t) <= 2 },
});
