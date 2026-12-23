// The search on screen, the same for the twelve penguins, for all of them and for the reader's own numbers: the
// strip with the threshold being tried, and under it the curve of the errors, a point at each step.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Axis, Point } from "@/scripts/learn/kit/plot";
import { countErrors, learn, midpoints } from "./model";
import type { Penguins } from "./penguins";
import { createCurve, createKey, createStrip, errorCount, sentenceHeight, words, type Strip } from "./view";

/** The curve's height, px: at its smallest, still easy to read, and with room to spare. */
const CURVE = { least: 92, good: 130, most: 200 };

/** A step of the search; the last one only shows what has been learned. */
export interface Trial {
  t: number;
  errors: number;
  best: { t: number; errors: number };
  end?: boolean;
}
export function* search({ x, y }: Penguins): Generator<Trial> {
  let last: Trial | undefined;
  for (const step of learn(x, y)) yield (last = step);
  if (last) yield { ...last.best, best: last.best, end: true };
}

export const searchWords = {
  it: {
    ...words.it,
    say: "Soglia {t} mm, a metà fra {a} e {b}: {errors} su {all}. {verdict}",
    first: "È la prima: la tengo.",
    better: "Meno di {before}: è la migliore finora.",
    same: "Come la migliore, {best} mm: tengo quella trovata prima.",
    worse: "La migliore resta {best} mm, con {least}.",
    end: "Finito: la soglia imparata è {best} mm, con {errors} su {all}.",
    outside: "Una soglia fuori da tutti i pinguini farebbe {errors}: non è fra quelle provate.",
  },
  en: {
    ...words.en,
    say: "Threshold {t} mm, halfway between {a} and {b}: {errors} out of {all}. {verdict}",
    first: "It is the first one: keep it.",
    better: "Fewer than {before}: the best so far.",
    same: "The same as the best, {best} mm: keep the one found first.",
    worse: "The best is still {best} mm, with {least}.",
    end: "Done: the learned threshold is {best} mm, with {errors} out of {all}.",
    outside: "A threshold outside all the penguins would make {errors}: it is not among those tried.",
  },
};
type SearchWord = keyof (typeof searchWords)["it"];
type Context<T extends object> = DemoContext<T, Trial, SearchWord>;

export interface Search {
  strip: Strip;
  elements: HTMLElement[];
  update(): void;
}

/** `tight`: the smallest mark, px, where both drawings would not fit on screen with those of `size`. */
export function createSearch<T extends object>(context: Context<T>, { axis, penguins, size, tight = size[0], rows }: { axis: Axis; penguins(): Penguins; size: [least: number, most: number]; tight?: number; rows?: number }): Search {
  const { stepper } = context;
  /** Where the line is drawn: it slides to the threshold of the step. */
  let shown = stepper.current.t, step = stepper.index;
  const tried = (): Point[] => Array.from({ length: stepper.index + (stepper.current.end ? 0 : 1) }, (_, i) => {
    const { t, errors } = stepper.at(i)!;
    return { x: t, y: errors };
  });
  /** The top of the curve's axis: it does not change while the search goes on. */
  let most = 1, counted: Penguins | undefined;
  const measure = () => {
    const { x, y } = penguins();
    if (counted?.x === x && counted.y === y) return;
    counted = { x, y };
    most = Math.max(6, ...midpoints(x).map((t) => countErrors(x, y, t)));
  };
  // Both drawings are to be seen together, over the control bar: with the sentence as well if the marks can stay of a
  // good size, or else alone, down to the smallest marks.
  let left = CURVE.most, chosen = tight, asked = "", askedFor: Penguins | undefined;
  const fit = (natural: number, stripHeight: (size: number) => number, width: number): number => {
    const room = context.room(), { x, y } = penguins();
    // (Asked at every frame of a glide.)
    const question = `${width} ${room} ${natural}`;
    if (asked === question && askedFor?.x === x && askedFor.y === y) return chosen;
    [asked, askedFor] = [question, { x, y }];
    const readable = room - sentenceHeight(context);
    const largest = (space: number, from: number) => {
      for (let size = natural; size >= from; size -= 0.5) if (stripHeight(size) <= space) return size;
      return null;
    };
    const withSentence = largest(readable - CURVE.good, size[0]);
    chosen = withSentence ?? largest(room - CURVE.good, size[0]) ?? largest(room - CURVE.least, tight) ?? tight;
    left = Math.max(CURVE.least, Math.min(CURVE.most, Math.floor((withSentence ? readable : room) - stripHeight(chosen))));
    return chosen;
  };
  const strip = createStrip(context, { axis, penguins, threshold: () => shown, size, fit, rows });
  const curve = createCurve(context, {
    axis, tried, height: () => left, most: () => (measure(), most), threshold: () => shown,
    best: () => ({ x: stepper.current.best.t, y: stepper.current.best.errors }),
  });
  const redraw = () => {
    strip.plot.redraw();
    curve.plot.redraw();
  };
  return {
    strip,
    elements: [createKey(context), strip.canvas, curve.canvas],
    update() {
      const from = shown, to = stepper.current.t, near = Math.abs(stepper.index - step) === 1;
      step = stepper.index;
      if (!near) {
        shown = to;
        return redraw();
      }
      context.glide((progress) => {
        shown = progress === 1 ? to : from + (to - from) * progress;
        redraw();
      });
    },
  };
}

/** The sentence of a step: the threshold tried, its errors, and what becomes of the best one. */
export function saySearch<T extends object>(context: Context<T>, { x, y }: Penguins): string {
  const { stepper, t: text } = context, { t, errors, best, end } = stepper.current;
  if (end) {
    const result = text("end", { best: t, errors: errorCount(context, errors), all: x.length });
    // With all of them on one side, the wrong ones are the other species. (The reader's data can be like that.)
    const long = y.filter((v) => v === 1).length, outside = Math.min(long, x.length - long);
    return outside < errors ? `${result} ${text("outside", { errors: errorCount(context, outside) })}` : result;
  }
  const before = stepper.index ? stepper.at(stepper.index - 1)!.best : undefined;
  const a = Math.max(...x.filter((v) => v < t)), b = Math.min(...x.filter((v) => v > t));
  const verdict = !before ? text("first")
    : errors < before.errors ? text("better", { before: before.errors })
    : errors === before.errors ? text("same", { best: best.t })
    : text("worse", { best: best.t, least: errorCount(context, best.errors) });
  return text("say", { t, a, b, errors: errorCount(context, errors), all: x.length, verdict });
}
