// The same on 141 real days: the stair that bends with each tree, and the two errors, side by side.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dry } from "../../days";
import { learn } from "../../model";
import { createDays, createErrors, createRow, element, fixed, isWide, keyOf, mark, pointsOf, room, stairs, until, words } from "../../view";

const TREES = 100, DEPTH = 2;
const { training, validation } = dry, old = pointsOf(training), fresh = pointsOf(validation);
const rows = new Map<string, ReturnType<typeof createRow>>();
const rowOf = (share: string) => rows.get(share) ?? rows.set(share, createRow(training, Number(share), DEPTH, TREES)).get(share)!;

export default defineDemo({
  initial: { share: "0.3" },
  text: {
    it: {
      ...words.it,
      start: "Nessun albero: la previsione è la media, {mean} mila bici. RMSE in validazione {error}.",
      say: "Alberi: {m}. RMSE sull’addestramento {seen}, in validazione {error}. {lowest}", best: "È il più basso finora.", worse: "Il più basso è stato {best}, con {kept}.",
    },
    en: {
      ...words.en,
      start: "No tree: the prediction is the mean, {mean} thousand bikes. RMSE in validation {error}.",
      say: "Trees: {m}. RMSE in training {seen}, in validation {error}. {lowest}", best: "It is the lowest so far.", worse: "The lowest was {best}, with {kept}.",
    },
  },
  steps: { run: ({ share }) => learn(training, validation, TREES, Number(share), DEPTH, Infinity), interval: 240 },
  mount(root, context) {
    const { store, stepper, t, number } = context;
    const height = () => (isWide() ? room(context, 265, 1, 200, 340) : room(context, 290, 0.5, 130, 240));
    const shape = createDays(context, {
      height,
      paint(plot) {
        const { share } = store.get(), row = rowOf(share);
        plot.points(old, { size: 4, packed: true });
        plot.points(fresh, { size: 6, shape: "ring", quiet: true, packed: true });
        plot.line(stairs(row.start, row.first(stepper.current.m), Number(share)));
      },
    });
    const errors = createErrors(context, {
      trees: () => TREES, height, y: { min: 0, max: 10, step: 2 },
      lines() {
        const all = until(stepper);
        return [{ points: all.map(({ m, seen }) => ({ x: m, y: seen })), dashed: true }, { points: all.map(({ m, error }) => ({ x: m, y: error })) }];
      },
      best: () => ({ x: stepper.current.kept, y: stepper.current.best }),
    });
    const choice = createChoice(context, "share", { label: t("share"), options: ["1", "0.3", "0.1"].map((value) => ({ value, text: number(Number(value)) })) });
    const sign = (day: "disc" | "ring", line: "line" | "dashes") => element("span", "", mark(day), mark(line));
    root.append(keyOf([sign("disc", "dashes"), t("seen")], [sign("ring", "line"), t("fresh")]), element("div", "pair", shape.canvas, errors.canvas), choice.element);
    return () => {
      choice.update();
      shape.plot.redraw();
      errors.plot.redraw();
    };
  },
  say({ store, stepper, t, locale }) {
    const { m, seen, error, kept, best } = stepper.current, two = (value: number) => fixed(value, locale);
    if (!m) return t("start", { mean: two(rowOf(store.get().share).start), error: two(error) });
    return t("say", { m, seen: two(seen), error: two(error), lowest: kept === m ? t("best") : t("worse", { best: two(best), kept }) });
  },
});
