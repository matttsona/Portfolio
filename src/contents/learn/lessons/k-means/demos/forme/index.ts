// Groups made on purpose, that anybody can see and k-means cannot.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { centreOf, total } from "../../model";
import { SHAPES as MADE, type Shape } from "../../shapes";
import { bestOf } from "../../starts";
import { beside, createField, drawBorders, drawCentres, drawPoints, isWide, share, SQUARE } from "../../view";

const found = Object.fromEntries(Object.entries(MADE).map(([name, { points, made }]) => {
  const best = bestOf(points, 2, 20), means = [0, 1].map((g) => centreOf(points, made, g, points[0]));
  return [name, { points, made: { groups: made, centres: means, total: total(points, made, means) }, kmeans: best }];
}));
const now = ({ shape, view }: Readonly<{ shape: string; view: string }>) => found[shape as Shape][view as "made" | "kmeans"];

export default defineDemo({
  initial: { shape: "strips", view: "made" },
  text: {
    it: { shape: "Forma", strips: "Strisce", ring: "Anello", sizes: "Grande e piccolo", view: "Gruppi", made: "Come li abbiamo fatti", kmeans: "K-means", sayMade: "I due gruppi come li abbiamo fatti. Con i centri nelle loro medie il totale sarebbe {total}.", say: "I due gruppi di k-means. Il totale è {total}, più basso di {other}, quello dei gruppi veri." },
    en: { shape: "Shape", strips: "Strips", ring: "Ring", sizes: "Large and small", view: "Groups", made: "As we made them", kmeans: "K-means", sayMade: "The two groups as we made them. With the centres at their means the total would be {total}.", say: "The two groups of k-means. The total is {total}, lower than {other}, that of the true groups." },
  },
  mount(root, context) {
    const { store, t: text } = context;
    const field = createField(context, {
      box: SQUARE, equal: true, labels: () => undefined, height: () => share(context, isWide() ? 290 : 380, 220, 400),
      paint(field) {
        const { points } = found[store.get().shape], { groups, centres } = now(store.get());
        if (store.get().view === "kmeans") drawBorders(field, centres);
        drawPoints(field, points, groups, 7);
        if (store.get().view === "kmeans") drawCentres(field, centres);
      },
    });
    const shape = createChoice(context, "shape", { label: text("shape"), options: (["strips", "ring", "sizes"] as const).map((value) => ({ value, text: text(value) })) });
    const view = createChoice(context, "view", { label: text("view"), options: (["made", "kmeans"] as const).map((value) => ({ value, text: text(value) })) });
    root.append(field.canvas, beside("knobs", shape.element, view.element));
    return () => {
      shape.update();
      view.update();
      field.plot.redraw();
    };
  },
  say({ store, t: text }) {
    const { made, kmeans } = found[store.get().shape];
    return store.get().view === "made" ? text("sayMade", { total: made.total }) : text("say", { total: kmeans.total, other: made.total });
  },
});
