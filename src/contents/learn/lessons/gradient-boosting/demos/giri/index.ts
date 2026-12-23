// The rounds of the boosting on the six days, each in three steps: the residuals, the tree that learns them, the share added.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { answer, boost, depth, mean, share, squares, table, trees, x, y, type Tree } from "../../model";
import { after, between, createDays, createTable, DEGREES, pointsOf, room, stairs, words } from "../../view";

const days = table(x, y), points = pointsOf(days);
interface Step {
  kind: "start" | "residuals" | "tree" | "add";
  m: number;
  /** The trees that are in the prediction, and the one that is coming. */
  row: Tree[];
  h?: Tree;
  before: number[];
  residuals: number[];
  F: number[];
}
function* rounds({ share }: { share: number }): Generator<Step> {
  let before: number[] = [];
  for (const { row, F } of boost(days, trees, share, depth)) {
    const m = row.length, residuals = y.map((value, i) => value - (m ? before[i] : F[i]));
    if (!m) yield { kind: "start", m, row: [], before: F, residuals, F };
    else {
      const step = { m, row: row.slice(0, -1), h: row[m - 1], before, residuals };
      yield { ...step, kind: "residuals", F: before };
      yield { ...step, kind: "tree", F: before };
      yield { ...step, kind: "add", row: [...row], F };
    }
    before = F;
  }
}

export default defineDemo({
  initial: { share },
  text: {
    it: {
      ...words.it, table: "Il conto, un giorno per riga", y: "vere", before: "prima", residual: "residuo", tree: "albero", next: "dopo",
      start: "Prima previsione: la media dei sei giorni, {sum} / 6 = {start}. Vale per ogni temperatura.",
      residuals: "Giro {m}, i residui. Per ogni giorno, bici vere meno previsione: a {x} gradi {y} − {f} = {r}. La somma dei quadrati è {left}.",
      split: "Giro {m}, l’albero impara i residui. Domanda: almeno {t} gradi? Se no, risponde la loro media, {no}. Se sì, {yes}.",
      add: "Giro {m}, si aggiunge una quota. A {x} gradi: {f} + {share} × {h} {=next}. Somma dei quadrati: da {before} a {left}.",
    },
    en: {
      ...words.en, table: "The calculation, a day in each row", y: "real", before: "before", residual: "residual", tree: "tree", next: "after",
      start: "First prediction: the mean of the six days, {sum} / 6 = {start}. It holds at every temperature.",
      residuals: "Round {m}, the residuals. For each day, real bikes minus prediction: at {x} degrees {y} − {f} = {r}. The sum of squares is {left}.",
      split: "Round {m}, the tree learns the residuals. Question: at least {t} degrees? If no, it answers their mean, {no}. If yes, {yes}.",
      add: "Round {m}, a share is added. At {x} degrees: {f} + {share} × {h} {=next}. Sum of squares: from {before} to {left}.",
    },
  },
  steps: { run: rounds, interval: 2600 },
  mount(root, context) {
    const { store, stepper, t, number } = context;
    let grown = 1, last = stepper.index;
    const chart = createDays(context, {
      height: () => room(context, 215, 1, 190),
      paint(plot) {
        const { share } = store.get(), { kind, row, h, before } = stepper.current, start = mean(y);
        const now = stairs(start, row, share), old = kind === "add" ? row.slice(0, -1) : row;
        const at = (x: number) => old.reduce((sum, tree) => sum + share * answer(tree, [x]), start);
        if (h) plot.line([{ x: h.t!, y: 0 }, { x: h.t!, y: 40 }], { thin: true });
        if (h && kind === "tree") {
          // What the tree would like to add, whole.
          const wish = stairs(start, [...row, h], share);
          for (let i = 0; i < wish.length; i += 2) {
            const middle = (wish[i].x + wish[i + 1].x) / 2, from = at(middle);
            plot.region({ x0: wish[i].x, x1: wish[i + 1].x, y0: from, y1: from + answer(h, [middle]) * grown }, { level: 0.1875, symbol: "h" });
          }
        }
        if (kind === "add") plot.line(stairs(start, old, share), { dashed: true, thin: true });
        plot.line(kind === "add" ? between(at, now, grown) : now, { symbol: "F" });
        if (kind === "residuals" || kind === "tree") points.forEach((point, i) => plot.line([point, { x: point.x, y: before[i] }], { thin: true, symbol: "r" }));
        plot.points(points, { size: 10, symbol: "y" });
        if (h && kind === "tree") for (const [side, x] of [[h.no!, (DEGREES.min + h.t!) / 2], [h.yes!, (h.t! + DEGREES.max) / 2]] as const) plot.text(number(side.value), { x, y: 0 }, { dy: -8, symbol: "h" });
      },
    });
    const slider = createSlider(context, "share", { label: t("share"), min: 0.1, max: 1, step: 0.1, symbol: "nu" });
    const sums = createTable([{ text: "°C" }, { text: t("y"), symbol: "y" }, { text: t("before"), symbol: "F" }, { text: t("residual"), symbol: "r" }, { text: t("tree"), symbol: "h" }, { text: t("next") }], t("table"));
    root.append(chart.canvas, slider.element);
    context.more.append(sums.element);
    return () => {
      const { kind, h, before, residuals, F } = stepper.current, now = stepper.index;
      slider.update();
      const shown = { start: 3, residuals: 3, tree: 4, add: 5 }[kind], short = (value: number) => number(value, 2);
      sums.update(x.map((degrees, i) => [short(degrees), short(y[i]), short(before[i]), kind === "start" ? "" : short(residuals[i]), kind === "tree" || kind === "add" ? short(answer(h!, [degrees])) : "", kind === "add" ? short(F[i]) : ""]), undefined, (_, column) => column === (kind === "start" ? 2 : shown));
      const came = now === last + 1;
      last = now;
      if (!came) {
        grown = 1;
        return chart.plot.redraw();
      }
      context.glide((progress) => {
        grown = progress;
        chart.plot.redraw();
      });
    };
  },
  say({ store, stepper, t, number }) {
    const { kind, m, h, before, residuals, F } = stepper.current, left = (F: readonly number[]) => number(squares(y.map((value, i) => value - F[i])), 1);
    if (kind === "start") return t("start", { sum: y.reduce((a, b) => a + b, 0), start: F[0] });
    if (kind === "residuals") return t("residuals", { m, x: x[0], y: y[0], f: after(number(before[0])), r: residuals[0], left: left(before) });
    if (kind === "tree") return t("split", { m, t: h!.t!, no: h!.no!.value, yes: h!.yes!.value });
    return t("add", { m, x: x[0], f: before[0], share: store.get().share, h: after(number(answer(h!, [x[0]]))), next: F[0], before: left(before), left: left(F) });
  },
});
