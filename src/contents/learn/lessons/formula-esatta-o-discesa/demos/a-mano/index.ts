// The same six days, the same line: the formula has it at once, the descent comes to it step by step.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { formatNumber } from "@/scripts/learn/kit/format";
import { createPlot } from "@/scripts/learn/kit/plot";
import { byFormula } from "../../model";
import { after, answerAt, ASKED, NEAR, SIX, sixRows, workOfFormula, workOfStep } from "../../samples";
import { big, createCanvas, tall } from "../../view";

const MOST = 12, LEFT = -10, RIGHT = 30, exact = byFormula(sixRows, SIX.y), wanted = answerAt(ASKED, exact), [rows, columns] = [sixRows.length, exact.length];
const gap = (steps: number) => Math.abs(answerAt(ASKED, after(steps)) - wanted);
/** The least that bring the two lines near enough at 18 degrees. */
const enough = Array.from({ length: MOST + 1 }, (_, steps) => steps).find((steps) => gap(steps) < NEAR);

export default defineDemo({
  initial: { steps: 0 },
  text: {
    it: {
      degrees: "temperatura (°C)", bikes: "bici (migliaia)", steps: "Passi", formula: "formula",
      none: "Nessun passo: la discesa parte da una retta piatta, a 0. A {asked} °C la formula prevede {wanted}. Le sono servite {exact} moltiplicazioni e divisioni.",
      one: "1 passo, {work} moltiplicazioni. A {asked} °C la discesa prevede {now}, la formula {wanted}: differenza {gap}.",
      say: "{steps} passi, {work} moltiplicazioni. A {asked} °C la discesa prevede {now}, la formula {wanted}: differenza {gap}.",
    },
    en: {
      degrees: "temperature (°C)", bikes: "bikes (thousands)", steps: "Steps", formula: "formula",
      none: "No step yet: the descent starts from a flat line, at 0. At {asked} °C the formula predicts {wanted}. It took {exact} multiplications and divisions.",
      one: "1 step, {work} multiplications. At {asked} °C the descent predicts {now}, the formula {wanted}: difference {gap}.",
      say: "{steps} steps, {work} multiplications. At {asked} °C the descent predicts {now}, the formula {wanted}: difference {gap}.",
    },
  },
  mount(root, context) {
    const { store, t } = context, canvas = createCanvas();
    const across = (weights: number[]) => [LEFT, RIGHT].map((x) => ({ x, y: answerAt(x, weights) }));
    const plot = createPlot(canvas, {
      x: { min: LEFT, max: RIGHT, step: 10, label: t("degrees") }, y: { min: 0, max: 40, step: 10, label: t("bikes") }, height: () => tall(context, 250, 220, 330),
      paint(plot) {
        const weights = after(store.get().steps);
        plot.axes();
        plot.line(across(exact), { dashed: true });
        plot.text(t("formula"), { x: 29, y: answerAt(29, exact) }, { align: "right", dy: -10 });
        plot.line(across(weights));
        plot.points(SIX.degrees.map((x, i) => ({ x, y: SIX.y[i] })), { size: 10 });
        plot.points([{ x: ASKED, y: answerAt(ASKED, weights) }], { shape: "ring", size: 14 });
      },
    }, context);
    const slider = createSlider(context, "steps", { label: t("steps"), min: 0, max: MOST });
    root.append(slider.element, canvas);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const { steps } = store.get(), work = big(steps * workOfStep(rows, columns), locale);
    return t(["none", "one"][steps] as "none" | undefined ?? "say", {
      steps, work, asked: ASKED, wanted, exact: workOfFormula(rows, columns), now: answerAt(ASKED, after(steps)), gap: formatNumber(gap(steps), locale, gap(steps) < 0.1 ? 3 : 2),
    });
  },
  goals: { near: ({ steps }) => steps === enough },
});
