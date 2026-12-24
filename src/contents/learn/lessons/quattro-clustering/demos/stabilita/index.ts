// Twenty times the groups again on 80% of the points: does a method agree with itself? And with the true groups?
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createKey } from "@/scripts/learn/kit/strip";
import { AGAIN, METHODS } from "../../runs";
import { createRows, share, words } from "../../view";

export const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;
type Set = keyof typeof AGAIN;

export default defineDemo({
  initial: { set: "penguins" },
  text: {
    it: { ...words.it, set: "Punti", penguins: "Pinguini", axis: "voto corretto", same: "con sé stesso, venti volte", right: "con i gruppi veri, in media", say: "Accordo con sé stesso, e con i gruppi veri. {list}.", one: "{name} {same} e {right}" },
    en: { ...words.en, set: "Points", penguins: "Penguins", axis: "adjusted score", same: "with itself, twenty times", right: "with the true groups, on average", say: "Agreement with itself, and with the true groups. {list}.", one: "{name} {same} and {right}" },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createRows(context, {
      axis: { min: -0.1, max: 1.03, step: 0.25, label: t("axis") }, height: () => share(context, 370, 230, 320),
      paint(plot, rowOf) {
        METHODS.forEach((method, m) => {
          const { same, right } = AGAIN[store.get().set as Set][method];
          plot.points(same.map((x) => ({ x, y: rowOf(m) })), { shape: "ring", size: 8, packed: true });
          plot.points([{ x: mean(right), y: rowOf(m) }], { shape: "square", size: 10 });
        });
      },
    });
    const set = createChoice(context, "set", { label: t("set"), options: (["penguins", "strips", "empty"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(canvas, createKey([{ mark: "ring", text: t("same") }, { mark: "square", text: t("right"), strong: true }]), set.element);
    return () => {
      set.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const runs = AGAIN[store.get().set as Set], show = (values: number[]) => number(Number(mean(values).toFixed(2)) + 0);
    return t("say", { list: METHODS.map((method) => t("one", { name: t(method), same: show(runs[method].same), right: show(runs[method].right) })).join(", ") });
  },
  goals: { stuck: ({ set }) => mean(AGAIN[set as Set].kmeans.same) > 0.9 && mean(AGAIN[set as Set].kmeans.right) < 0.1 },
});
