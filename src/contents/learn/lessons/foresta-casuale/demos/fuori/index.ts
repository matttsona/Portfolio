// The chance of never being drawn, for groups of every size: a product of equal factors.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { leftOut } from "../../crowd";
import { createCanvas, element } from "../../view";

const MOST = 50;

export default defineDemo({
  initial: { n: 2 },
  text: {
    it: {
      slider: "Persone, n", x: "persone nel gruppo, n", y: "resta fuori, %",
      say: "Un sorteggio la salta {a} volte su {n}. I sorteggi sono {n}: {product} {=value}. Resta fuori circa {share} volte su 100.",
      one: "Con una persona sola il sorteggio è uno, ed esce lei per forza: non resta mai fuori.", more: "{f} × … × {f}, {n} volte",
    },
    en: {
      slider: "People, n", x: "people in the group, n", y: "left out, %",
      say: "One draw misses them {a} times out of {n}. There are {n} draws: {product} {=value}. They are left out about {share} times out of 100.",
      one: "With a single person there is one draw, and they must come out: they are never left out.", more: "{f} × … × {f}, {n} times",
    },
  },
  mount(root, context) {
    const { store, t } = context, canvas = createCanvas();
    const points = Array.from({ length: MOST }, (_, i) => ({ x: i + 1, y: 100 * leftOut(i + 1) }));
    const plot = createPlot(canvas, {
      x: { min: 0, max: MOST, step: 10, label: t("x") },
      y: { min: 0, max: 50, step: 10, label: t("y") },
      padding: { left: 30, right: 12, top: 26, bottom: 40 },
      height: () => 240,
      paint(plot) {
        const now = points[store.get().n - 1];
        plot.axes();
        plot.line([{ x: 0, y: 100 / Math.E }, { x: MOST, y: 100 / Math.E }], { dashed: true });
        plot.points(points, { size: 4, quiet: true, packed: true });
        plot.points([now], { size: 9 });
        plot.highlight(now, 9);
      },
    }, context);
    const slider = createSlider(context, "n", { label: t("slider"), min: 1, max: MOST, symbol: "n" });
    slider.element.classList.add("inline");
    root.append(element("div", "", canvas), slider.element);
    return () => {
      plot.redraw();
      slider.update();
    };
  },
  say({ store, t, number }) {
    const { n } = store.get(), f = `${n - 1}/${n}`;
    if (n === 1) return t("one");
    return t("say", { a: n - 1, n, product: n <= 5 ? Array.from({ length: n }, () => f).join(" × ") : t("more", { f, n }), value: leftOut(n), share: number(100 * leftOut(n), 0) });
  },
});
