// How many groups: the total and the silhouette for one to six of them, on the penguins and where there are none.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { ALL, fromScale, SCALED, toScale } from "../../penguins";
import { bestOf, scattered, silhouette } from "../../starts";
import { beside, createField, drawBorders, drawCentres, drawPoints, isWide, MANY, share, SQUARE, words } from "../../view";

export const MOST = 6;
/** As many points as the penguins, anywhere in a square. */
const NOWHERE = scattered(ALL.length, 1);
const DATA = { penguins: { seen: SCALED, drawn: ALL, box: MANY, from: fromScale, to: toScale }, nothing: { seen: NOWHERE, drawn: NOWHERE, box: SQUARE, from: undefined, to: undefined } };
type Kind = keyof typeof DATA;
const same = <P>(p: P) => p;
const found = new Map<string, ReturnType<typeof look>>();
function look(kind: Kind) {
  const { seen } = DATA[kind], best = Array.from({ length: MOST }, (_, i) => bestOf(seen, i + 1, 20));
  return best.map((division, i) => ({ ...division, share: division.total / best[0].total, silhouette: i ? silhouette(seen, division) : null }));
}
const of = (kind: string) => found.get(kind) ?? found.set(kind, look(kind as Kind)).get(kind)!;

export default defineDemo({
  initial: { data: "penguins", k: 3 },
  text: {
    it: { ...words.it, data: "Punti", penguins: "Pinguini", nothing: "A caso", k: "Gruppi k", curve: "Totale", silhouette: "Silhouette", many: "gruppi k", one: "Con un gruppo solo il totale è {total}. La silhouette ha bisogno di almeno due gruppi.", say: "Con k = {k} il totale è {total}, il {share}% di quello con un gruppo solo. La silhouette media è {silhouette}." },
    en: { ...words.en, data: "Points", penguins: "Penguins", nothing: "At random", k: "Groups k", curve: "Total", silhouette: "Silhouette", many: "groups k", one: "With a single group the total is {total}. The silhouette needs at least two groups.", say: "With k = {k} the total is {total}, {share}% of the total with a single group. The mean silhouette is {silhouette}." },
  },
  mount(root, context) {
    const { store, t: text } = context, now = () => DATA[store.get().data as Kind];
    const height = () => share(context, isWide() ? 310 : 400, 210, 380);
    const field = createField(context, {
      box: () => now().box, labels: () => (store.get().data === "penguins" ? { x: text("flipper"), y: text("bill") } : undefined), height,
      paint(field) {
        const { drawn, from = same, to = same } = now(), { groups, centres } = of(store.get().data)[store.get().k - 1], shown = centres.map(from);
        drawPoints(field, drawn, groups, 6);
        drawBorders(field, shown, { from, to });
        drawCentres(field, shown);
      },
    });
    const curves = createField(context, {
      box: { x: { min: 1, max: MOST, step: 1 }, y: { min: 0, max: 1, step: 0.25 } }, labels: { x: text("many"), y: "" }, height: () => (isWide() ? height() : 200),
      paint({ plot }) {
        const all = of(store.get().data), { k } = store.get(), totals = all.map(({ share }, i) => ({ x: i + 1, y: share })), scores = all.flatMap(({ silhouette }, i) => (silhouette === null ? [] : [{ x: i + 1, y: silhouette }]));
        plot.line([{ x: k, y: 0 }, { x: k, y: 1 }], { dashed: true, thin: true });
        plot.line(totals);
        plot.points(totals, { size: 8 });
        plot.line(scores, { thin: true });
        plot.points(scores, { size: 9, shape: "triangle" });
        plot.text(text("curve"), { x: 1.15, y: totals[0].y }, { align: "left", dy: 4 });
        plot.text(text("silhouette"), { x: MOST, y: scores.at(-1)!.y }, { align: "right", dy: -12 });
      },
    });
    const data = createChoice(context, "data", { label: text("data"), options: (["penguins", "nothing"] as const).map((value) => ({ value, text: text(value) })) });
    const k = createSlider(context, "k", { label: text("k"), min: 1, max: MOST });
    if (isWide()) root.append(beside("drawings", field.canvas, curves.canvas));
    else {
      root.append(field.canvas);
      context.more.append(curves.canvas);
    }
    root.append(beside("knobs", data.element, k.element));
    return () => {
      data.update();
      k.update();
      field.plot.redraw();
      curves.plot.redraw();
    };
  },
  say({ store, t: text, number }) {
    const { data, k } = store.get(), { total, share, silhouette } = of(data)[k - 1];
    return silhouette === null ? text("one", { total }) : text("say", { k, total, share: number(share * 100, 1), silhouette: number(silhouette, 3) });
  },
});
