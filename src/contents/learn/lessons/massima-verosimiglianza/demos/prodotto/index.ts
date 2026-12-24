// The product of many probabilities becomes too small for the computer; the sum of their logarithms does not.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { longProduct, zeros } from "../../samples";
import { tall } from "../../view";

const LONG = 2000;

export default defineDemo({
  initial: {},
  text: {
    it: { x: "lanci", y: "somma dei logaritmi", short: "{count} lanci. Prodotto: {product}. Somma dei logaritmi: {sum}.", say: "{count} lanci. Prodotto: zero virgola, {zeros} zeri, poi la prima cifra. Somma dei logaritmi: {sum}.", gone: "{count} lanci. Prodotto: 0, il computer non riesce più a scriverlo. Somma dei logaritmi: {sum}." },
    en: { x: "tosses", y: "sum of the logarithms", short: "{count} tosses. Product: {product}. Sum of the logarithms: {sum}.", say: "{count} tosses. Product: zero point, {zeros} zeros, then the first digit. Sum of the logarithms: {sum}.", gone: "{count} tosses. Product: 0, the computer can no longer write it. Sum of the logarithms: {sum}." },
  },
  steps: {
    *run() {
      for (const count of [2, 10, 100, 500, 1000, 1200, 1500, LONG]) yield count;
    },
    inputs: [],
    interval: 1600,
  },
  mount(root, context) {
    const { stepper, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: LONG, step: 500, label: t("x") }, y: { min: -1300, max: 0, step: 500, label: t("y") },
      padding: { top: 26, right: 20, bottom: 38, left: 52 }, height: () => tall(context, 200, 190, 280),
      paint(plot) {
        const count = stepper.current as number, { sum, product } = longProduct(count);
        plot.axes();
        // (Where the product has already gone.)
        if (!product) plot.region({ x0: 1220, x1: count }, { level: 0.0625 });
        plot.line([{ x: 0, y: 0 }, { x: count, y: sum }]);
        plot.points([{ x: count, y: sum }], { size: 10 });
      },
    }, context);
    root.append(canvas);
    return plot.redraw;
  },
  say({ stepper, t, number }) {
    const count = stepper.current as number, { product, sum } = longProduct(count), said = { count, sum: number(sum, count < 100 ? 2 : 0) };
    if (!product) return t("gone", said);
    return count <= 10 ? t("short", { ...said, product: number(product, count === 10 ? 4 : 2) }) : t("say", { ...said, zeros: zeros(sum) });
  },
});
