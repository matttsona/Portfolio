// Two judges: the silhouette, which looks at the groups only, and the adjusted score, which knows the true ones.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createKey } from "@/scripts/learn/kit/strip";
import { look, two } from "../../results";
import { createRows, share, words } from "../../view";

const OFFERED = ["round", "sizes", "strips", "ring"] as const;
const bestOf = (shape: string) => look(shape).rows.reduce((best, row) => (two(row.silhouette) > two(best.silhouette) ? row : best));

export default defineDemo({
  initial: { shape: "round" },
  text: {
    it: { ...words.it, shape: "Punti", axis: "voto", silhouette: "silhouette", right: "voto corretto", say: "Silhouette dei gruppi veri: {truth}. La più alta fra i metodi: {best}, {high}, con voto corretto {score}.", tie: "Silhouette dei gruppi veri: {truth}. I quattro metodi danno tutti {high}, con voto corretto {score}." },
    en: { ...words.en, shape: "Points", axis: "score", silhouette: "silhouette", right: "adjusted score", say: "Silhouette of the true groups: {truth}. The highest among the methods: {best}, {high}, with an adjusted score of {score}.", tie: "Silhouette of the true groups: {truth}. All four methods give {high}, with an adjusted score of {score}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createRows(context, {
      axis: { min: -0.1, max: 1, step: 0.25, label: t("axis") }, height: () => share(context, 330, 230, 320),
      paint(plot, rowOf) {
        const { rows, truth } = look(store.get().shape);
        plot.line([{ x: truth, y: 0.55 }, { x: truth, y: 4.75 }], { dashed: true });
        rows.forEach(({ silhouette, score }, m) => {
          plot.points([{ x: score, y: rowOf(m) }], { shape: "ring", size: 12 });
          plot.points([{ x: silhouette, y: rowOf(m) }], { shape: "square", size: 9 });
        });
      },
    });
    const shape = createChoice(context, "shape", { label: t("shape"), options: OFFERED.map((value) => ({ value, text: t(value) })) });
    root.append(canvas, createKey([{ mark: "square", text: t("silhouette"), strong: true }, { mark: "ring", text: t("right") }]), shape.element);
    return () => {
      shape.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { shape } = store.get(), { rows, truth } = look(shape), best = bestOf(shape), tie = rows.every((row) => two(row.silhouette) === two(best.silhouette));
    return t(tie ? "tie" : "say", { truth: number(two(truth)), best: t(best.method), high: number(two(best.silhouette)), score: number(two(best.score)) });
  },
  goals: { biased: ({ shape }) => look(shape).rows[0].silhouette > look(shape).truth + 0.2 },
});
