// A payment to move among those of a day: how far it is from the mean of each column by itself, and how far from the
// nearest payment, the two columns together.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { mean } from "../../model";
import { DAY, EUROS, HOURS, lookAt } from "../../samples";
import { cafe, clock, pointOf, tall } from "../../view";

const MOST = 90, HOUR = { min: 6, max: 23 }, EURO = { min: 1, max: 85 }, dots = DAY.map(pointOf), middle = [HOURS, EUROS].map((j) => mean(DAY.map((row) => row[j])));
const held = (value: number, { min, max }: { min: number; max: number }) => Math.max(min, Math.min(max, value));

export default defineDemo({
  initial: { hour: 20.5, euros: 48 },
  text: {
    it: { x: "ora", y: "euro", hour: "Ora", euros: "Euro", say: "Alle {hour}, {euros} €. Ora: a {z1} deviazioni dalla media. Euro: a {z2}. Pagamento più vicino: a {near}." },
    en: { x: "hour", y: "euros", hour: "Hour", euros: "Euros", say: "At {hour}, €{euros}. Hour: {z1} deviations from the mean. Euros: {z2}. Nearest payment: {near} away." },
  },
  mount(root, context) {
    const { store, t, number, signal } = context;
    const { canvas, plot } = cafe(context, {
      labels: { x: t("x"), y: t("y") }, most: MOST, height: () => tall(context, 250, 200, 340),
      paint(plot) {
        const { hour, euros } = store.get();
        plot.axes();
        plot.line([{ x: middle[HOURS], y: 0 }, { x: middle[HOURS], y: MOST }], { dashed: true, thin: true });
        plot.line([{ x: 5, y: middle[EUROS] }, { x: 24, y: middle[EUROS] }], { dashed: true, thin: true });
        plot.points(dots, { shape: "ring", size: 7 });
        plot.points([{ x: hour, y: euros }], { shape: "square", size: 12 });
      },
    });
    const square = {}, move = ({ x, y }: { x: number; y: number }) => store.set({ hour: held(Math.round(x * 10) / 10, HOUR), euros: held(Math.round(y), EURO) });
    dragPoint(canvas, plot, {
      grab: (at, touch) => (Math.hypot((at.x - store.get().hour) / 19, (at.y - store.get().euros) / MOST) < (touch ? 0.1 : 0.05) ? square : null),
      from: () => ({ x: store.get().hour, y: store.get().euros }),
      move: (_, to) => move(to),
      place: move,
    }, signal);
    const sliders = [createSlider(context, "hour", { label: t("hour"), ...HOUR, step: 0.1, show: clock }), createSlider(context, "euros", { label: t("euros"), ...EURO, show: (value) => number(value) })];
    root.append(canvas, ...sliders.map(({ element }) => element));
    return () => {
      sliders.forEach(({ update }) => update());
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { hour, euros } = store.get(), { apart, near } = lookAt([hour, euros]);
    return t("say", { hour: clock(hour), euros, z1: number(apart[HOURS], 1), z2: number(apart[EUROS], 1), near: number(near, 1) });
  },
  goals: {
    hidden({ hour, euros }) {
      const { apart, near } = lookAt([hour, euros]);
      return apart.every((far) => far < 1.5) && near > 1;
    },
  },
});
