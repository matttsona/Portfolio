// The descent by hand: only the error here and the slope under the feet are in sight. The slope of the line is held at
// 0.5, so the bottom is not the one the reader knows.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import type { Axis, Point } from "@/scripts/learn/kit/plot";
import { alone } from "../../model";
import { beside, createSheet, drawCurve, drawSlope, share } from "../../view";

const B: Axis = { min: 0, max: 26, step: 2 }, { error, slope } = alone(0.5);
/** How far the reader sees, to each side. */
const SIGHT = 1.6;
const isBottom = (b: number) => Math.abs(slope(b)) < 1e-6;
/** The places seen in this visit, in both languages. */
const visited = new WeakMap<object, Point[]>();

export default defineDemo({
  initial: { b: 3 },
  text: {
    it: {
      error: "errore", b: "Intercetta b",
      say: "Con b = {b} l’errore è {error}. Sotto i piedi {way}.",
      right: "la curva scende verso destra, {how}", left: "la curva scende verso sinistra, {how}",
      steep: "ripida", gentle: "dolce", faint: "appena appena",
      flat: "è piatto: da qui non si scende più. La nebbia si alza, e sei sul fondo",
    },
    en: {
      error: "error", b: "Intercept b",
      say: "With b = {b} the error is {error}. Under your feet {way}.",
      right: "the curve goes down to the right, {how}", left: "the curve goes down to the left, {how}",
      steep: "steeply", gentle: "gently", faint: "only just",
      flat: "it is flat: there is no further down from here. The fog lifts, and you are at the bottom",
    },
  },
  mount(root, context) {
    const { store, t: text } = context;
    const seen = visited.get(store) ?? [];
    visited.set(store, seen);
    const sheet = createSheet(context, {
      x: { ...B, label: "b" }, y: { min: 0, max: 1200, step: 300, label: text("error") }, height: () => share(context, 200, 1, 200, 380),
      paint(sheet) {
        const { b } = store.get(), here = { x: b, y: error(b) }, { plot } = sheet;
        if (isBottom(b)) drawCurve(sheet, error, B);
        else {
          if (b - SIGHT > B.min) plot.region({ x0: B.min, x1: b - SIGHT }, { level: 0.125 });
          if (b + SIGHT < B.max) plot.region({ x0: b + SIGHT, x1: B.max }, { level: 0.125 });
          drawSlope(sheet, here, slope(b), 30);
        }
        plot.points(seen, { size: 4, packed: true });
        plot.points([here], { size: 12 });
        plot.highlight(here, 11);
      },
    });
    const slider = createSlider(context, "b", { label: text("b"), min: B.min, max: B.max, step: 0.5 });
    root.append(sheet.canvas, beside("knobs", slider.element));
    return () => {
      const { b } = store.get();
      if (!seen.some(({ x }) => x === b)) seen.push({ x: b, y: error(b) });
      sheet.plot.redraw();
      slider.update();
    };
  },
  say({ store, t: text }) {
    const { b } = store.get(), under = slope(b), size = Math.abs(under);
    const how = text(size > 72 ? "steep" : size > 18 ? "gentle" : "faint");
    return text("say", { b, error: error(b), way: isBottom(b) ? text("flat") : text(under < 0 ? "right" : "left", { how }) });
  },
  goals: { bottom: ({ b }) => isBottom(b) },
});
