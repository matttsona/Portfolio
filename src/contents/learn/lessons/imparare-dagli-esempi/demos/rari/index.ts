// How often a sample misleads. Every error it can show, as tall as it is likely, counted exactly: past the two edges it
// misleads. Under it, that chance beside the ceiling the formula promises.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { chances, misleads, misled, promise } from "../../model";
import { createCanvas, tall } from "../../view";

type State = { n: number; gap: number; share: number };
const LEAST = 2, MOST = 30;
const exact = ({ n, gap, share }: State) => 100 * misled(n, share / 100, gap / 100);
const ceiling = ({ n, gap }: State) => 100 * promise(n, gap / 100, 1);

export default defineDemo({
  initial: { n: 100, gap: 10, share: 50 },
  text: {
    it: {
      n: "Esempi nel campione", gap: "Distanza tollerata", share: "Errore vero", points: "{n} punti", x: "errore visto nel campione, %", really: "davvero", promised: "promessa",
      say: "Campioni di {n} esempi che ingannano di più di {gap} punti: {exact}%. La formula promette: al massimo {ceiling}%.",
      nothing: "Campioni di {n} esempi che ingannano di più di {gap} punti: {exact}%. La formula qui arriva a 100%, cioè non promette niente.",
    },
    en: {
      n: "Examples in the sample", gap: "Distance allowed", share: "True error", points: "{n} points", x: "error seen in the sample, %", really: "really", promised: "promised",
      say: "Samples of {n} examples that mislead by more than {gap} points: {exact}%. The formula promises: {ceiling}% at most.",
      nothing: "Samples of {n} examples that mislead by more than {gap} points: {exact}%. Here the formula reaches 100%, so it promises nothing.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const edges = () => [store.get().share - store.get().gap, store.get().share + store.get().gap];
    const { canvas, plot } = createCanvas(context, {
      x: { min: -5, max: 105, step: 25, label: t("x") }, y: { min: 0, max: 1.12, step: 0 }, padding: { top: 8, right: 10, bottom: 38, left: 10 }, height: () => tall(context, 420, 150, 240),
      paint(plot) {
        const { n, gap, share } = store.get(), all = chances(n, share / 100), top = Math.max(...all);
        all.forEach((chance, wrong) => {
          if (chance < top / 500) return;
          plot.region({ x0: (100 * (wrong - 0.5)) / n, x1: (100 * (wrong + 0.5)) / n, y0: 0, y1: chance / top }, { level: misleads(wrong / n, share / 100, gap / 100) ? 1 : 0.25 });
        });
        plot.axes();
        for (const x of edges()) if (x > -5 && x < 105) plot.line([{ x, y: 0 }, { x, y: 1.12 }], { dashed: true, symbol: "gap" });
      },
    });
    plot.dragX({
      grab(at, touch) {
        const side = edges().findIndex((x) => plot.distanceX(x, at.x) < (touch ? 22 : 10));
        return side < 0 ? null : { x: edges()[side], side: side ? 1 : -1 };
      },
      move: ({ side }, x) => void store.set({ gap: Math.max(LEAST, Math.min(MOST, Math.round(side * (x - store.get().share)))) }),
    });
    const bars = createCanvas(context, {
      x: { min: 0, max: 100, step: 25 }, y: { min: 0, max: 2, step: 0 }, padding: { top: 2, right: 14, bottom: 24, left: 72 }, height: () => 78,
      paint(plot) {
        const state = store.get();
        plot.axes();
        for (const [row, value, name, level] of [[1, exact(state), "really", 1], [0, ceiling(state), "promised", 0.25]] as const) {
          plot.region({ x0: 0, x1: value, y0: row + 0.2, y1: row + 0.8 }, { level });
          plot.line([{ x: 0, y: row + 0.2 }, { x: value, y: row + 0.2 }, { x: value, y: row + 0.8 }, { x: 0, y: row + 0.8 }], { thin: true });
          plot.text(t(name), { x: -3, y: row + 0.5 }, { align: "right", dy: 4 });
          plot.text(`${number(value, 1)}%`, { x: value + (value > 75 ? -2 : 2), y: row + 0.5 }, { align: value > 75 ? "right" : "left", dy: 4 });
        }
      },
    });
    const sliders = [
      createSlider(context, "n", { label: t("n"), min: 10, max: 400, step: 10, symbol: "n" }),
      createSlider(context, "gap", { label: t("gap"), min: LEAST, max: MOST, symbol: "gap", show: (n) => t("points", { n }) }),
      createSlider(context, "share", { label: t("share"), min: 5, max: 95, step: 5, show: (n) => `${n}%` }),
    ];
    root.append(...sliders.map(({ element }) => element), canvas, bars.canvas);
    return () => {
      for (const slider of sliders) slider.update();
      plot.redraw();
      bars.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const state = store.get(), most = ceiling(state);
    return t(most < 100 ? "say" : "nothing", { n: state.n, gap: state.gap, exact: number(exact(state), 2), ceiling: number(most, 2) });
  },
  goals: { sure: (state) => state.gap === 10 && ceiling(state) < 5 },
});
