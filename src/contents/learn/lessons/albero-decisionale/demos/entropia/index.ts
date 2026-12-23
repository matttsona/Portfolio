// Gini and entropy on the same group, as the share of survivors goes from 0 to 1.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { entropy, gini, type Passenger } from "@/scripts/learn/kit/trees/tree";
import { element } from "../../view";

const TEN = 10;
const group = (s: number, n: number): Passenger[] => Array.from({ length: n }, (_, i) => ({ x: [], y: i < s ? 1 : 0 }));
const curve = (measure: (people: Passenger[]) => number) => Array.from({ length: 101 }, (_, i) => ({ x: i / 100, y: measure(group(i, 100)) }));
const curves = { gini: curve(gini), entropy: curve(entropy) };

export default defineDemo({
  initial: { s: 2 },
  text: {
    it: { slider: "Sopravvissuti su 10", x: "parte dei sopravvissuti", entropy: "entropia", gini: "Gini", say: "p = {p}, q = {q}. Entropia: {p} × log₂ (1/{p}) + {q} × log₂ (1/{q}) ≈ {p} × {lp} + {q} × {lq} ≈ {h}. Gini: {g}.", pure: "Tutti con la stessa etichetta: entropia 0, Gini 0.", half: "Metà e metà: entropia 0,5 × 1 + 0,5 × 1 = 1, Gini 0,5. Sono i due massimi." },
    en: { slider: "Survivors out of 10", x: "share of survivors", entropy: "entropy", gini: "Gini", say: "p = {p}, q = {q}. Entropy: {p} × log₂ (1/{p}) + {q} × log₂ (1/{q}) ≈ {p} × {lp} + {q} × {lq} ≈ {h}. Gini: {g}.", pure: "All with the same label: entropy 0, Gini 0.", half: "Half and half: entropy 0.5 × 1 + 0.5 × 1 = 1, Gini 0.5. These are the two highest values." },
  },
  mount(root, context) {
    const canvas = document.createElement("canvas"), { t: text, store } = context;
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: 1, step: 0.2, label: text("x") }, y: { min: 0, max: 1, step: 0.25 }, padding: { top: 22, bottom: 40, left: 36, right: 12 }, height: () => 260,
      paint(plot) {
        const { s } = store.get(), p = s / TEN;
        plot.axes();
        plot.line([{ x: p, y: 0 }, { x: p, y: 1 }], { thin: true });
        plot.line(curves.entropy, { symbol: "H" });
        plot.line(curves.gini, { symbol: "G", dashed: true });
        plot.text(text("entropy"), { x: 0.5, y: 1 }, { symbol: "H", dy: 18 });
        plot.text(text("gini"), { x: 0.5, y: 0.5 }, { symbol: "G", dy: 18 });
        plot.points([{ x: p, y: entropy(group(s, TEN)) }], { symbol: "H", size: 10 });
        plot.points([{ x: p, y: gini(group(s, TEN)) }], { symbol: "G", size: 10, shape: "frame" });
      },
    }, context);
    const slider = createSlider(context, "s", { label: text("slider"), min: 0, max: TEN });
    root.append(canvas, slider.element);
    return () => {
      plot.redraw();
      slider.update();
    };
  },
  say(context) {
    const { s } = context.store.get(), p = s / TEN, q = (TEN - s) / TEN, number = (value: number) => context.number(value, 3);
    if (p === 0 || q === 0) return context.t("pure");
    if (p === q) return context.t("half");
    return context.t("say", { p, q, lp: number(Math.log2(1 / p)), lq: number(Math.log2(1 / q)), h: number(entropy(group(s, TEN))), g: number(gini(group(s, TEN))) });
  },
});
