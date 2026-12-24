// Twelve penguins, joined two by two from the nearest: the points on one side, the tree that grows on the other.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { climb, type Join } from "../../model";
import { TWELVE } from "../../penguins";
import { distance, table } from "../../tree";
import { beside, createField, createTree, FEW, listed, share, words } from "../../view";

const JOINS = climb(table(TWELVE), "average");
/** The numbers that would run into another one over their point. */
const UNDER = new Set([1, 5, 6, 12]), RIGHT = new Set([3, 8, 11]);
/** The two points, one from each group, that are nearest: where the join is drawn. */
function touch({ a, b }: Join) {
  const pairs = a.flatMap((i) => b.map((j) => ({ i, j, d: distance(TWELVE[i], TWELVE[j]) })));
  return pairs.sort((p, q) => p.d - q.d)[0];
}
export function* walk(): Generator<{ done: number }> {
  for (let done = 0; done <= JOINS.length; done++) yield { done };
}

export default defineDemo({
  initial: {},
  text: {
    it: { ...words.it, start: "Dodici pinguini, dodici gruppi da uno.", say: "Si uniscono {a} con {b}: distanza {d}. Restano {left} gruppi.", last: "Si uniscono {a} con {b}: distanza {d}. Resta un gruppo solo." },
    en: { ...words.en, start: "Twelve penguins, twelve groups of one.", say: "{a} joins {b}: distance {d}. {left} groups are left.", last: "{a} joins {b}: distance {d}. One group is left." },
  },
  steps: { run: walk, interval: 1100 },
  mount(root, context) {
    const { stepper, t } = context, height = () => share(context, 150, 190, 330);
    const field = createField(context, { box: FEW, height, paint(plot) {
      const { done } = stepper.current;
      JOINS.slice(0, done).forEach((join, i) => {
        const { i: from, j: to } = touch(join);
        plot.line([TWELVE[from], TWELVE[to]], { thin: i < done - 1 });
      });
      plot.points(TWELVE, { shape: "disc", size: 8 });
      TWELVE.forEach((p, i) => (RIGHT.has(i + 1) ? plot.text(` ${i + 1}`, p, { align: "left", dy: 4 }) : plot.text(String(i + 1), p, { align: "center", dy: UNDER.has(i + 1) ? 17 : -9 })));
    } });
    const tree = createTree(context, { joins: () => JOINS, made: () => stepper.current.done, top: 38, step: 10, label: t("far"), names: (i) => String(i + 1), height });
    root.append(beside("drawings", field.canvas, tree.canvas));
    return () => {
      field.plot.redraw();
      tree.plot.redraw();
    };
  },
  say({ stepper, t, number, locale }) {
    const { done } = stepper.current;
    if (!done) return t("start");
    const { a, b, height } = JOINS[done - 1], name = (group: number[]) => listed(group.map((i) => i + 1).sort((p, q) => p - q), locale);
    return t(done < JOINS.length ? "say" : "last", { a: name(a), b: name(b), d: number(height), left: JOINS.length + 1 - done });
  },
});
