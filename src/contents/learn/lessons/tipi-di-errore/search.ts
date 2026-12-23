// The search for the threshold that costs least, on screen: the strip with the threshold being tried, and under it the
// curve of the cost. The same for the people to learn from and for the reader's own twelve.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Axis } from "@/scripts/learn/kit/plot";
import { choose, type Cells } from "./model";
import type { People } from "./people";
import { createCurve, createStrip, share, words, type Strip } from "./view";

export interface Costs {
  missed: number;
  alarm: number;
}
/** A step of the search; the last one only shows what has been chosen. */
export interface Trial {
  t: number;
  cells: Cells;
  cost: number;
  best: { t: number; cost: number };
  end?: boolean;
}
export function* search({ x, y }: People, { missed, alarm }: Costs): Generator<Trial> {
  const cellsAt = new Map<number, Cells>();
  let last: Trial | undefined;
  for (const step of choose(x, y, missed, alarm)) {
    cellsAt.set(step.t, step.cells);
    yield (last = step);
  }
  if (last) yield { ...last.best, cells: cellsAt.get(last.best.t)!, best: last.best, end: true };
}

export const searchWords = {
  it: {
    ...words.it, missed: "Quanto costa uno sfuggito", alarm: "Quanto costa un falso allarme", cost: "costo",
    say: "Soglia {t}: sfuggiti {fn} × {missed} + falsi allarmi {fp} × {alarm} = {cost}. {verdict}",
    lower: "È il costo più basso finora.", higher: "Il più basso resta {least}, a soglia {best}.",
    end: "Finito. Soglia scelta: {t}. Sfuggiti {fn} × {missed} + falsi allarmi {fp} × {alarm} = {cost}.",
  },
  en: {
    ...words.en, missed: "What a missed patient costs", alarm: "What a false alarm costs", cost: "cost",
    say: "Threshold {t}: missed {fn} × {missed} + false alarms {fp} × {alarm} = {cost}. {verdict}",
    lower: "The lowest cost so far.", higher: "The lowest is still {least}, at threshold {best}.",
    end: "Done. Chosen threshold: {t}. Missed {fn} × {missed} + false alarms {fp} × {alarm} = {cost}.",
  },
};
type Context<T extends object> = DemoContext<T, Trial, keyof (typeof searchWords)["it"]>;

/** Opened on the result; the reader can go back to the first step. Once for each visit, not at a change of language. */
const opened = new WeakSet<object>();

/** `rest`: px of everything else that has to be on screen with the drawings. */
export function createSearch<T extends Costs>(context: Context<T>, { axis, people, size, rest }: { axis: Axis; people(): People; size: [number, number]; rest: number }): { strip: Strip; elements: HTMLElement[]; update(): void } {
  const { stepper } = context;
  if (!opened.has(stepper)) {
    opened.add(stepper);
    stepper.seek(Infinity);
  }
  const all = () => Array.from({ length: stepper.index + (stepper.current.end ? 0 : 1) }, (_, i) => stepper.at(i)!);
  const strip = createStrip(context, { axis, people, threshold: () => stepper.current.t, size, budget: () => share(context, rest, 0.55, 140, 300) });
  /** The top of the axis: it stands still while the search goes on. */
  let most = 1, counted = "", countedFor: number[] | undefined;
  const top = () => {
    const { x, y } = people(), { missed, alarm } = context.store.get(), asked = `${missed} ${alarm} ${y.join("")}`;
    if (counted !== asked || countedFor !== x) most = Math.max(4, ...[...choose(x, y, missed, alarm)].map(({ cost }) => cost));
    [counted, countedFor] = [asked, x];
    return most;
  };
  const curve = createCurve(context, {
    axis, most: top, label: () => context.t("cost"), threshold: () => stepper.current.t, height: () => share(context, rest, 0.45, 115, 210),
    lines: () => [all().map(({ t, cost }) => ({ x: t, y: cost }))], best: () => ({ x: stepper.current.best.t, y: stepper.current.best.cost }),
  });
  return {
    strip,
    elements: [strip.canvas, curve.canvas],
    update() {
      strip.plot.redraw();
      curve.plot.redraw();
    },
  };
}

export function saySearch<T extends Costs>({ store, stepper, t: text }: Context<T>): string {
  const { t, cells: { fn, fp }, cost, best, end } = stepper.current, { missed, alarm } = store.get();
  if (end) return text("end", { t, fn, fp, missed, alarm, cost });
  const verdict = best.t === t ? text("lower") : text("higher", { least: best.cost, best: best.t });
  return text("say", { t, fn, fp, missed, alarm, cost, verdict });
}
