// Two arrows, stretched and put one after the other: where do they end?
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { factor, tall } from "../../view";

const U = [2, 1], V = [-1, 2], TARGET = [3, 4];
const end = (a: number, b: number) => [a * U[0] + b * V[0], a * U[1] + b * V[1]];

export default defineDemo({
  initial: { a: 1, b: -1 },
  text: {
    it: { x: "primo numero", y: "secondo numero", a: "Volte la prima", b: "Volte la seconda", say: "{a} × (2; 1) + {b} × (−1; 2) = ({x}; {y}).", there: "È il punto cerchiato.", target: "arrivo" },
    en: { x: "first number", y: "second number", a: "Times the first", b: "Times the second", say: "{a} × (2, 1) + {b} × (−1, 2) = ({x}, {y}).", there: "It is the ringed point.", target: "goal" },
  },
  mount(root, context) {
    const { store, t } = context;
    const plane = createPlane(context, {
      reach: 6.4, height: () => tall(context, 240), labels: { x: t("x"), y: t("y") },
      paint({ plot, arrow }) {
        const { a, b } = store.get(), half = [a * U[0], a * U[1]], to = end(a, b);
        plot.points([pair(TARGET)], { shape: "ring", size: 17 });
        plot.text(t("target"), pair(TARGET), { dy: -15 });
        arrow(half, { symbol: "a" });
        arrow(to, { from: half, symbol: "b" });
        arrow(to, { dashed: true });
      },
    });
    const sliders = [
      createSlider(context, "a", { label: t("a"), min: -2, max: 3, step: 0.5, symbol: "a" }),
      createSlider(context, "b", { label: t("b"), min: -2, max: 2, step: 0.5, symbol: "b" }),
    ];
    root.append(plane.canvas, ...sliders.map(({ element }) => element));
    return () => {
      sliders.forEach(({ update }) => update());
      plane.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { a, b } = store.get(), [x, y] = end(a, b), said = t("say", { a: factor(a, number), b: factor(b, number), x: x + 0, y: y + 0 });
    return x === TARGET[0] && y === TARGET[1] ? `${said} ${t("there")}` : said;
  },
  goals: { reach: ({ a, b }) => end(a, b).every((x, i) => x === TARGET[i]) },
});
