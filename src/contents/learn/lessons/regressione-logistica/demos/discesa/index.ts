// The descent on the 4070 messages: the S takes its place a step at a time.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { costOf, learn, sigmoid } from "../../model";
import { all, TEN, tens } from "../../messages";
import { createCurve, element, figures } from "../../view";

const STEPS = 60;
/** (Kept: the demo and its exercise ask for the same descent.) */
const known = new Map<number, { w: number; b: number; cost: number }[]>();
function descent(rate: number) {
  if (!known.has(rate)) known.set(rate, [...learn(tens, all.y, rate, STEPS)].map(({ w, b }) => ({ w, b, cost: costOf(tens, all.y, w, b) })));
  return known.get(rate)!;
}

export default defineDemo({
  initial: { rate: 8 },
  text: {
    it: {
      x: "cifre nel messaggio", y: "spam, %", rate: "Tasso di apprendimento", w: "w {=w}", b: "b {=b}", cost: "costo medio {=cost}",
      start: "Si parte da w = 0 e b = 0: la curva dice 50% a tutti. Costo medio {cost}.", say: "Passo {n}: costo medio {cost}, il 50% è a {half} cifre.", up: "Passo {n}: il costo è salito a {cost}. Il passo era troppo lungo.",
    },
    en: {
      x: "digits in the message", y: "spam, %", rate: "Learning rate", w: "w {=w}", b: "b {=b}", cost: "mean cost {=cost}",
      start: "You start from w = 0 and b = 0: the curve says 50% to everyone. Mean cost {cost}.", say: "Step {n}: mean cost {cost}, 50% is at {half} digits.", up: "Step {n}: the cost has gone up to {cost}. The step was too long.",
    },
  },
  steps: { run: ({ rate }) => descent(rate)[Symbol.iterator]() as IterableIterator<{ w: number; b: number; cost: number }>, interval: 260 },
  mount(root, context) {
    const { stepper, t, number } = context, line = element("p", "figures");
    const curve = createCurve(context, { x: t("x"), y: t("y"), height: () => Math.max(180, Math.min(300, context.room() - 260)), line: (digits) => sigmoid((stepper.current.w * digits) / TEN + stepper.current.b) });
    const rate = createSlider(context, "rate", { label: t("rate"), min: 1, max: 50 });
    root.append(curve.canvas, line, rate.element);
    return () => {
      const { w, b, cost } = stepper.current;
      curve.plot.redraw();
      rate.update();
      figures([t("w", { w: number(w, 2) }), t("b", { b: number(b, 2) }), t("cost", { cost: number(cost, 3) })], line);
    };
  },
  say({ stepper, t, number }) {
    const { w, b, cost } = stepper.current, n = stepper.index, values = { n, cost: number(cost, 3), half: number((-b / w) * TEN, 1) };
    if (!n) return t("start", values);
    return t(cost > stepper.at(n - 1)!.cost ? "up" : "say", values);
  },
  goals: { up: ({ rate }) => descent(rate).some(({ cost }, i, all) => i > 0 && cost > all[i - 1].cost + 1e-9) },
});
