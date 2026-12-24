// What the lesson's demos draw with: a day with its measures and the model's steps, the answers for one hour against
// the truth, and the pieces of the error as the knob turns.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot, type Point, type Shape } from "@/scripts/learn/kit/plot";
import { KNOB, truthAt } from "./days";
import { split } from "./model";
import "./view.css";

/** The words every demo needs. */
export const words = {
  it: { hour: "ora del giorno", degrees: "temperatura, °C", knob: "Intervalli", knobAxis: "intervalli m", pieces: "gradi al quadrato", truth: "vera", mean: "media", bias2: "bias al quadrato", variance: "varianza", error: "errore in tutto", noise: "rumore" },
  en: { hour: "hour of the day", degrees: "temperature, °C", knob: "Intervals", knobAxis: "intervals m", pieces: "degrees squared", truth: "true", mean: "mean", bias2: "bias squared", variance: "variance", error: "total error", noise: "noise" },
};
type Word = keyof (typeof words)["it"];
type Context = Omit<DemoContext<object, unknown, Word>, "store" | "stepper">;

/** px for a drawing: what is left when the control bar and `rest` px of other things are on screen with it. */
export const tall = ({ room }: Pick<Context, "room">, rest: number, least = 200, most = 340) => Math.max(least, Math.min(most, Math.floor(room() - rest)));
const newCanvas = () => {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  return canvas;
};
type Drawing = { canvas: HTMLCanvasElement; plot: Plot };

const CURVE: Point[] = Array.from({ length: 97 }, (_, i) => ({ x: i / 4, y: truthAt(i / 4) }));
/** One answer for each equal interval, as a line that goes up and down in steps. */
const stairs = (answers: readonly number[]): Point[] => answers.flatMap((y, j) => [j, j + 1].map((edge) => ({ x: (edge * 24) / answers.length, y })));

/** The day: the true temperature dashed, the measures, the model's answers; those of other days thin. */
export function createDay(context: Context, { measures, answers, others = () => [], hour, height }: { measures(): readonly number[]; answers(): readonly number[]; others?(): readonly (readonly number[])[]; hour?(): number; height(): number }): Drawing {
  const canvas = newCanvas();
  const plot = createPlot(canvas, {
    x: { min: 0, max: 24, step: 6, label: context.t("hour") }, y: { min: 0, max: 28, step: 5, label: context.t("degrees") },
    padding: { top: 24, right: 12, bottom: 38, left: 30 },
    height,
    paint(plot) {
      plot.axes();
      for (const other of others()) plot.line(stairs(other), { thin: true });
      const all = measures();
      plot.points(all.map((y, i) => ({ x: ((i + 0.5) * 24) / all.length, y })), { size: 5, quiet: true });
      if (hour) plot.line([{ x: hour(), y: 0 }, { x: hour(), y: 28 }], { thin: true });
      plot.line(CURVE, { dashed: true });
      plot.line(stairs(answers()));
    },
  }, context);
  return { canvas, plot };
}

/**
 * The answers to one question, each on its own row, with the true answer and their mean as two uprights: between them
 * the bias, shaded; at the foot, as far as one standard deviation on both sides of the mean, the spread.
 */
export function createTarget(context: Context, { answers, truth, now, rows, range, height, progress = () => 1 }: { answers(): readonly number[]; truth(): number; /** The answer just come, falling into its place. */ now?(): number; rows(): number; range(): { min: number; max: number }; height(): number; progress?(): number }): Drawing {
  const canvas = newCanvas();
  const plot = createPlot(canvas, {
    x: () => ({ ...range(), label: context.t("degrees") }), y: () => ({ min: -2.6, max: rows() + 0.4, step: 0 }),
    padding: { top: 24, right: 14, bottom: 38, left: 14 },
    height,
    paint(plot) {
      const all = answers(), { center, variance } = split([...all], truth()), top = rows() + 0.4, spread = Math.sqrt(variance);
      plot.region({ x0: Math.min(center, truth()), x1: Math.max(center, truth()), y0: -2.6, y1: top }, { level: 0.125, symbol: "bias" });
      plot.axes();
      plot.line([{ x: truth(), y: -2.6 }, { x: truth(), y: top }], { dashed: true, symbol: "truth" });
      plot.line([{ x: center, y: -2.6 }, { x: center, y: top }], { symbol: "center" });
      const last = now?.() ?? -1;
      plot.points(all.map((x, i) => ({ x, y: i === last ? top + (rows() - i - 0.5 - top) * progress() : rows() - i - 0.5 })), { size: 7, symbol: "answer" });
      if (spread) {
        plot.line([{ x: center - spread, y: -1.3 }, { x: center + spread, y: -1.3 }], { symbol: "variance" });
        for (const side of [-1, 1]) plot.line([{ x: center + side * spread, y: -1.9 }, { x: center + side * spread, y: -0.7 }], { symbol: "variance" });
      }
      // (The two names on opposite sides, so that they never meet.)
      const right = truth() >= center;
      plot.text(` ${context.t("truth")} `, { x: truth(), y: top }, { align: right ? "left" : "right", dy: -6, symbol: "truth" });
      plot.text(` ${context.t("mean")} `, { x: center, y: top }, { align: right ? "right" : "left", dy: -6, symbol: "center" });
    },
  }, context);
  return { canvas, plot };
}

export interface Curve {
  /** One value for each notch, from the first drawn. */
  values: readonly number[];
  shape: Shape;
  line: "full" | "dashed" | "thin";
  symbol?: string;
}
/** The pieces of the error for each notch of the knob, from the notch `from`. */
export function createPieces(context: Context, { curves, noise, now, from = 0, most, height, progress = () => 1 }: { curves(): Curve[]; noise: number; now(): number; from?: number; most: number; height(): number; progress?(): number }): Drawing {
  const canvas = newCanvas(), notches = KNOB.slice(from);
  const plot = createPlot(canvas, {
    x: { min: -0.4, max: notches.length - 0.6, step: 0, label: context.t("knobAxis") }, y: { min: 0, max: most, step: most > 12 ? 5 : 2, label: context.t("pieces") },
    padding: { top: 24, right: 12, bottom: 40, left: 30 },
    height,
    paint(plot) {
      plot.region({ y0: 0, y1: noise }, { level: 0.0625, symbol: "noise" });
      plot.axes();
      const at = Math.max(0, now() - 1) + (now() - Math.max(0, now() - 1)) * progress();
      plot.line([{ x: at, y: 0 }, { x: at, y: most }], { thin: true });
      notches.forEach((m, i) => plot.text(context.number(m), { x: i, y: 0 }, { dy: 16 }));
      for (const { values, shape, line, symbol } of curves()) {
        const points = values.map((y, x) => ({ x, y })), last = points.at(-1), before = points.at(-2);
        if (last && before) points[points.length - 1] = { x: before.x + (last.x - before.x) * progress(), y: before.y + (last.y - before.y) * progress() };
        if (points.length > 1) plot.line(points, { dashed: line === "dashed", thin: line === "thin", symbol });
        plot.points(points, { shape, size: 8, symbol });
      }
    },
  }, context);
  return { canvas, plot };
}

/** One step on, the drawing goes from the last state to this one (0 to 1); anywhere else it is there at once. */
export function followSteps({ stepper, glide }: Pick<DemoContext<object, unknown>, "stepper" | "glide">): (draw: (progress: number) => void) => void {
  let last = stepper.index;
  return (draw) => {
    const next = stepper.index === last + 1;
    last = stepper.index;
    if (next) glide(draw);
    else draw(1);
  };
}
