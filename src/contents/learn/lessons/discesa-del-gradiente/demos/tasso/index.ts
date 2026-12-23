// The learning rate: the same descent with short steps, right ones, long ones, and too long ones.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import type { Axis } from "@/scripts/learn/kit/plot";
import { alone, downhill } from "../../model";
import { beside, createSheet, drawCurve, element, isWide, openAtEnd, share, writer } from "../../view";

const STEPS = 20, NEAR = 33.3, { error, slope } = alone(0.8);
const run = (rate: number) => [...downhill(0, slope, rate, STEPS)].map(({ value }) => value);
/** The first step with the error under 33.3; -1, never. */
const arrival = (rate: number) => run(rate).findIndex((b) => error(b) < NEAR);
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { rate: 0.01 },
  text: {
    it: {
      error: "errore", rate: "Tasso",
      begin: "Si parte da b = 0, con l’errore a {error}.",
      say: "Passo {i}: b = {old} − {rate} × {after} {new}. Errore {error}.",
      arrives: "Sotto 33,3 al passo {i}", slow: "20 passi non bastano", away: "A ogni passo l’errore cresce",
    },
    en: {
      error: "error", rate: "Rate",
      begin: "The start is b = 0, with the error at {error}.",
      say: "Step {i}: b = {old} − {rate} × {after} {new}. Error {error}.",
      arrives: "Below 33.3 at step {i}", slow: "20 steps are not enough", away: "At every step the error grows",
    },
  },
  steps: { run: ({ rate }) => downhill(0, slope, rate, STEPS), interval: 900 },
  mount(root, context) {
    const { store, stepper, t: text } = context;
    openAtEnd(opened, stepper);
    /** Half the width of the drawing: it doubles when the descent runs away. */
    const reach = () => {
      const far = Math.max(...Array.from({ length: stepper.index + 1 }, (_, i) => Math.abs(stepper.at(i)!.value - 10)));
      let half = 12;
      while (half < far) half *= 2;
      return half;
    };
    const across = (): Axis => ({ min: 10 - reach(), max: 10 + reach() });
    const sheet = createSheet(context, {
      x: () => ({ ...across(), label: "b" }), y: () => ({ min: 0, max: Math.ceil((33.2 + 6 * reach() ** 2) / 100) * 100, label: text("error") }), left: 48,
      height: () => share(context, isWide() ? 230 : 270, 1, 200, 380),
      paint(sheet) {
        const { plot } = sheet, points = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!.value).map((b) => ({ x: b, y: error(b) }));
        drawCurve(sheet, error, across());
        if (points.length > 1) plot.line(points, { thin: true });
        plot.points(points, { size: 6, packed: true });
        plot.points([points[0]], { shape: "square", size: 9 });
        plot.points([points.at(-1)!], { size: 10 });
        plot.highlight(points.at(-1)!, 11);
      },
    });
    const slider = createSlider(context, "rate", { label: text("rate"), min: 0.005, max: 0.2, step: 0.005 });
    const figures = element("p", "figures"), verdict = element("span", "total");
    figures.append(verdict);
    root.append(sheet.canvas, beside("knobs", slider.element), figures);
    return () => {
      const { rate } = store.get(), at = arrival(rate);
      sheet.plot.redraw();
      slider.update();
      verdict.textContent = text(at >= 0 ? "arrives" : rate > 1 / 6 ? "away" : "slow", { i: at });
    };
  },
  say({ store, stepper, t: text, locale, number }) {
    const { value } = stepper.current, old = stepper.at(stepper.index - 1), write = writer(locale);
    if (!old) return text("begin", { error: error(value) });
    return text("say", { i: stepper.index, old: write.plain(old.value, 3), rate: number(store.get().rate, 3), after: write.after(old.slope, 3), new: write.result(value, 3), error: write.plain(error(value), 3) });
  },
  goals: { fast: ({ rate }) => arrival(rate) >= 0 && arrival(rate) <= 3, away: ({ rate }) => rate > 1 / 6 },
});
