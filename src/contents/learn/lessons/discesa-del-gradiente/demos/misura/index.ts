// The slope of the error, measured: a small move, and how much the error changes for it. Then the exact expression.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import type { Axis } from "@/scripts/learn/kit/plot";
import { alone, degrees, measured, residuals, y } from "../../model";
import { beside, createSheet, drawCurve, drawSlope, element, share, writer } from "../../view";

const B: Axis = { min: 0, max: 20, step: 5 }, { error, slope } = alone(0.8);

export default defineDemo({
  initial: { b: 5, move: "1" },
  text: {
    it: {
      error: "errore", b: "Intercetta b", move: "Spostamento",
      say: "Con b = {b} l’errore è {here}; con b = {next} è {there}. Cambia di {change} in {move}: la pendenza misurata è {change} / {move} {result}.",
      exact: "Conto esatto. Residui: {list} {sum}. Pendenza: −2 × {after} {slope}.",
    },
    en: {
      error: "error", b: "Intercept b", move: "Move",
      say: "With b = {b} the error is {here}; with b = {next} it is {there}. It changes by {change} over {move}: the measured slope is {change} / {move} {result}.",
      exact: "Exact sum. Residuals: {list} {sum}. Slope: −2 × {after} {slope}.",
    },
  },
  mount(root, context) {
    const { store, t: text, locale } = context, write = writer(locale);
    const sheet = createSheet(context, {
      x: { ...B, label: "b" }, y: { min: 0, max: 700, step: 100, label: text("error") }, height: () => share(context, 330, 1, 190, 360),
      paint(sheet) {
        const { b, move } = store.get(), next = b + Number(move), { plot, within } = sheet;
        within(() => {
          drawCurve(sheet, error, B);
          // Through the two points, prolonged: the slope just measured.
          drawSlope(sheet, { x: b, y: error(b) }, measured(error, b, Number(move)), 70);
          plot.line([{ x: b, y: error(b) }, { x: next, y: error(b) }, { x: next, y: error(next) }], { dashed: true, thin: true });
          plot.points([{ x: next, y: error(next) }], { shape: "ring", size: 9 });
          plot.points([{ x: b, y: error(b) }], { size: 10 });
        });
      },
    });
    const slider = createSlider(context, "b", { label: text("b"), min: 0, max: 19, step: 0.5 });
    const choice = createChoice(context, "move", { label: text("move"), options: ["1", "0.1", "0.01", "0.001"].map((value) => ({ value, text: context.number(Number(value), 3) })) });
    const exact = element("p", "figures");
    root.append(sheet.canvas, beside("knobs", slider.element, choice.element));
    context.more.append(exact);
    return () => {
      const { b } = store.get(), rest = residuals(degrees, y, { a: 0.8, b }), sum = rest.reduce((total, r) => total + r, 0);
      sheet.plot.redraw();
      slider.update();
      choice.update();
      exact.textContent = text("exact", { list: rest.map((r, i) => (i ? write.after(r) : write.plain(r))).join(" + "), sum: write.result(sum), after: write.after(sum), slope: write.result(slope(b)) });
    };
  },
  say({ store, t: text, locale }) {
    const { b, move } = store.get(), far = Number(move), here = error(b), there = error(b + far), write = writer(locale);
    return text("say", { b: write.plain(b), next: write.plain(b + far, 3), here: write.plain(here, 6), there: write.plain(there, 6), change: write.plain(there - here, 6), move: write.plain(far, 3), result: write.result(measured(error, b, far), 3) });
  },
});
