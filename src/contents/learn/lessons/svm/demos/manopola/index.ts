// A hundred penguins that no straight border separates, and the price of being inside the street.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { HUNDRED, lowest, mistakes, PRICES, rescale, type Street, validate, widest, widthOf } from "../../samples";
import { createStreet, drawing, groups, tall } from "../../view";

const { seen } = rescale(HUNDRED.seen, HUNDRED.rest), learn = (cases: typeof seen, price: number) => widest(cases, price, 1e-5);
const streets: Street[] = PRICES.map((price) => learn(seen, price)), wrong = streets.map((street) => mistakes(street, seen)), aside = validate(HUNDRED.seen, learn);
const best = lowest(aside), LAST = PRICES.length - 1, MOST = 45;

export default defineDemo({
  initial: { notch: 0 },
  text: {
    it: { mass: "massa, scala comune", depth: "becco, scala comune", mistakes: "sbagli su 100", seen: "visti", aside: "da parte", say: "C = {price}: strada larga {width}, la reggono {hold} pinguini. Sbagli: {seen} sui visti, {aside} su quelli messi da parte." },
    en: { mass: "mass, common scale", depth: "bill, common scale", mistakes: "mistakes out of 100", seen: "seen", aside: "kept aside", say: "C = {price}: street {width} wide, held up by {hold} penguins. Mistakes: {seen} on those seen, {aside} on those kept aside." },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const plane = createStreet(context, {
      reach: 2.8, labels: { x: t("mass"), y: t("depth") }, height: () => tall(context, 330, 190, 320), border: () => streets[store.get().notch],
      paint: ({ plot }) => groups(plot, seen, 8),
    });
    const canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: 0, max: LAST, step: 0 }, y: { min: 0, max: MOST, step: 15, label: t("mistakes") }, padding: { top: 22, right: 12, bottom: 20, left: 30 }, height: () => (innerWidth < 768 ? 104 : 124),
      paint(plot) {
        const { notch } = store.get(), line = (values: number[]) => values.map((y, x) => ({ x, y }));
        plot.axes();
        plot.line([{ x: notch, y: 0 }, { x: notch, y: MOST }], { thin: true });
        plot.line(line(wrong), { dashed: true });
        plot.line(line(aside));
        plot.points([{ x: notch, y: wrong[notch] }], { shape: "ring", size: 9 });
        plot.points([{ x: notch, y: aside[notch] }], { size: 9 });
        for (const x of [0, 3, 6, 9, 12]) plot.text(number(PRICES[x], 2), { x, y: 0 }, { dy: 15, align: x === LAST ? "right" : "center" });
      },
    }, context);
    const slider = createSlider(context, "notch", { label: "C", min: 0, max: LAST, show: (notch) => number(PRICES[notch], 2) });
    root.append(plane.canvas, slider.element, canvas);
    return () => {
      slider.update();
      plane.plot.redraw();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { notch } = store.get(), street = streets[notch];
    return t("say", { price: number(PRICES[notch], 2), width: number(widthOf(street), 2), hold: street.push.filter(Boolean).length, seen: wrong[notch], aside: aside[notch] });
  },
  goals: { chosen: ({ notch }) => notch === best },
});
