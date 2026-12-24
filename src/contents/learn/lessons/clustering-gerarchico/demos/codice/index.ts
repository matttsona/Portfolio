// The code's own demo: a few numbers on a line, joined two by two, and the tree over them.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { climb, distances, type Join, type Link } from "../../model";
import { createTree, share, words } from "../../view";

const LINKS: Link[] = ["average", "nearest", "farthest"], START = [2, 3, 7, 9, 15];
export type Step = { joins: Join[]; done: number };
export function* walk({ values, link }: { values: number[]; link: string }): Generator<Step> {
  const joins = climb(distances(values), link as Link);
  for (let done = 0; done <= joins.length; done++) yield { joins, done };
}

export default defineDemo({
  initial: { values: START, link: "average" },
  text: {
    it: { ...words.it, link: "Distanza fra gruppi", start: "Numeri: {values}. Ognuno è un gruppo da solo.", say: "I due gruppi più vicini sono {a} e {b}. Distanza {d}." },
    en: { ...words.en, link: "Distance between groups", start: "Numbers: {values}. Each is a group of its own.", say: "The two nearest groups are {a} and {b}. Distance {d}." },
  },
  steps: { run: walk, interval: 1100 },
  mount(root, context) {
    const { store, stepper, t, number } = context, top = () => Math.max(1, ...stepper.current.joins.map(({ height }) => height)) * 1.1;
    const tree = createTree(context, {
      joins: () => stepper.current.joins, made: () => stepper.current.done, top, step: () => (top() > 40 ? 20 : top() > 15 ? 5 : top() > 6 ? 2 : 1), label: t("far"),
      names: (i) => number(store.get().values[i]), height: () => share(context, 280, 200, 280),
    });
    const link = createChoice(context, "link", { label: t("link"), options: LINKS.map((value) => ({ value, text: t(value) })) });
    link.element.classList.add("long");
    root.append(tree.canvas, link.element);
    return () => {
      link.update();
      tree.plot.redraw();
    };
  },
  say({ store, stepper, t, number, locale }) {
    const { joins, done } = stepper.current, { values } = store.get(), all = (list: number[]) => list.map((value) => number(value)).join(locale === "it" ? "; " : ", ");
    if (!done) return t("start", { values: all(values) });
    const { a, b, height } = joins[done - 1], name = (group: number[]) => `[${all(group.map((i) => values[i]).sort((p, q) => p - q))}]`;
    return t("say", { a: name(a), b: name(b), d: number(height) });
  },
});
