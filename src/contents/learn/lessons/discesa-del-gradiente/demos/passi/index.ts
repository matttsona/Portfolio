// The rule at work on one parameter: the slope here, the step, the new value. The line follows.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import type { Axis } from "@/scripts/learn/kit/plot";
import { alone, downhill } from "../../model";
import { beside, createDays, createSheet, createTable, drawCurve, drawSlope, half, isWide, writer } from "../../view";

const B: Axis = { min: 0, max: 20, step: 5 }, RATE = 0.05, STEPS = 8, { error, slope } = alone(0.8);

export default defineDemo({
  initial: { start: 0 },
  text: {
    it: {
      error: "errore", start: "Partenza b", table: "I passi della discesa", step: "passo", slope: "pendenza", move: "sposta",
      begin: "Si parte da b = {b}: l’errore è {error}, la pendenza {slope}.",
      say: "Pendenza {slope}. Nuovo b = {old} − {rate} × {after} {new}. Ora l’errore è {error}.",
      still: "Pendenza 0: b resta {new}. Sei già sul fondo, e l’errore è {error}.",
    },
    en: {
      error: "error", start: "Start b", table: "The steps of the descent", step: "step", slope: "slope", move: "move",
      begin: "The start is b = {b}: the error is {error}, the slope {slope}.",
      say: "Slope {slope}. New b = {old} − {rate} × {after} {new}. Now the error is {error}.",
      still: "Slope 0: b stays {new}. You are already at the bottom, and the error is {error}.",
    },
  },
  steps: { run: ({ start }) => downhill(start, slope, RATE, STEPS), interval: 2200 },
  mount(root, context) {
    const { store, stepper, t: text, locale } = context, write = writer(locale);
    let grown = 1, before = stepper.index;
    /** Where the ball is: on its way from the step before. */
    const place = () => {
      const now = stepper.current.value, from = stepper.at(stepper.index - 1)?.value ?? now;
      return from + (now - from) * grown;
    };
    const height = () => half(context, isWide() ? 170 : 240);
    const sheet = createSheet(context, {
      x: { ...B, label: "b" }, y: { min: 0, max: 700, step: 200, label: text("error") }, height,
      paint(sheet) {
        const { plot } = sheet, b = place(), from = stepper.at(stepper.index - 1)?.value;
        drawCurve(sheet, error, B);
        if (from !== undefined) {
          // Across, the step; down, what it gains.
          drawSlope(sheet, { x: from, y: error(from) }, slope(from), 40);
          plot.line([{ x: from, y: error(from) }, { x: b, y: error(from) }, { x: b, y: error(b) }], { dashed: true, thin: true });
        }
        plot.points(Array.from({ length: stepper.index }, (_, i) => stepper.at(i)!.value).map((v) => ({ x: v, y: error(v) })), { size: 5, packed: true });
        plot.points([{ x: b, y: error(b) }], { size: 12 });
        plot.highlight({ x: b, y: error(b) }, 11);
      },
    });
    const line = createDays(context, height, () => ({ a: 0.8, b: place() }));
    const slider = createSlider(context, "start", { label: text("start"), min: 0, max: 20 });
    const table = createTable([{ text: text("step") }, { text: "b" }, { text: text("slope") }, { text: text("move") }, { text: text("error") }], text("table"));
    root.append(beside("drawings", sheet.canvas, line.canvas), beside("knobs", slider.element));
    context.more.append(table.element);
    const draw = () => {
      sheet.plot.redraw();
      line.plot.redraw();
    };
    return () => {
      const now = stepper.index, came = now === before + 1;
      before = now;
      if (came) context.glide((progress) => {
        grown = progress;
        draw();
      });
      else {
        grown = 1;
        draw();
      }
      slider.update();
      table.update(Array.from({ length: now + 1 }, (_, i) => {
        const { value, slope } = stepper.at(i)!;
        return [String(i), write.plain(value, 3), write.plain(slope), write.plain(-RATE * slope, 3), write.plain(error(value))];
      }), now);
    };
  },
  say({ stepper, t: text, locale }) {
    const { value, slope } = stepper.current, old = stepper.at(stepper.index - 1), write = writer(locale);
    if (!old) return text("begin", { b: value, error: error(value), slope });
    if (Math.abs(old.slope) < 1e-9) return text("still", { new: value, error: error(value) });
    return text("say", { slope: write.plain(old.slope, 3), old: write.plain(old.value, 3), rate: RATE, after: write.after(old.slope, 3), new: write.result(value, 3), error: write.plain(error(value), 3) });
  },
});
