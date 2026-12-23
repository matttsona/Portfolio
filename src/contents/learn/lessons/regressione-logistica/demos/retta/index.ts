// The straight line of the lesson on regression and the S, on the same messages.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { sigmoid, straight } from "../../model";
import { all } from "../../messages";
import { createCurve, percent } from "../../view";

const line = straight(all.x, all.y);
/** Where the descent of the lesson arrives (demos/discesa), for a digit at a time. */
const CURVE = { w: 0.682, b: -4.09 };
const answer = (model: string, digits: number) => (model === "line" ? line.a * digits + line.b : sigmoid(CURVE.w * digits + CURVE.b));

export default defineDemo({
  initial: { model: "line", digits: 10 },
  text: {
    it: { x: "cifre nel messaggio", y: "spam, %", model: "Modello", line: "retta", curve: "curva a S", digits: "Cifre", say: "Con {n} cifre la risposta è {share}.", over: "Con {n} cifre la risposta è {share}: più di sempre. Non è una probabilità." },
    en: { x: "digits in the message", y: "spam, %", model: "Model", line: "straight line", curve: "S curve", digits: "Digits", say: "With {n} digits the answer is {share}.", over: "With {n} digits the answer is {share}: more than always. It is not a probability." },
  },
  mount(root, context) {
    const { store, t } = context;
    const curve = createCurve(context, { x: t("x"), y: t("y"), range: [0, 150], height: () => Math.max(180, Math.min(300, context.room() - 290)), line: (digits) => answer(store.get().model, digits), at: () => store.get().digits });
    const model = createChoice(context, "model", { label: t("model"), options: (["line", "curve"] as const).map((value) => ({ value, text: t(value) })) }), digits = createSlider(context, "digits", { label: t("digits"), min: 0, max: 30 });
    root.append(curve.canvas, digits.element, model.element);
    return () => {
      curve.plot.redraw();
      digits.update();
      model.update();
    };
  },
  say(context) {
    const { model, digits } = context.store.get(), share = answer(model, digits);
    return context.t(share > 1 ? "over" : "say", { n: digits, share: share > 1 ? `${context.number(100 * share, 1)}%` : percent(context, share) });
  },
  goals: { over: ({ model, digits }) => answer(model, digits) > 1 },
});
