// The finished tree and a line across it: the branches it cuts are the groups.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { climb } from "../../model";
import { TWELVE } from "../../penguins";
import { cut, leftAt, table } from "../../tree";
import { beside, createField, createTree, drawGroups, FEW, share, words } from "../../view";

const JOINS = climb(table(TWELVE), "average");

export default defineDemo({
  initial: { height: 20 },
  text: {
    it: { ...words.it, slider: "Altezza del taglio", say: "Taglio a {height}. I gruppi sono {n}, di {sizes} pinguini.", one: "Taglio a {height}. Il gruppo è uno solo." },
    en: { ...words.en, slider: "Height of the cut", say: "Cut at {height}. There are {n} groups, of {sizes} penguins.", one: "Cut at {height}. There is one group only." },
  },
  mount(root, context) {
    const { store, t } = context, height = () => share(context, 200, 190, 330);
    const field = createField(context, { box: FEW, height, paint: (plot) => {
      // (More groups than marks: from seven on, no mark can tell them apart.)
      const left = leftAt(JOINS, store.get().height), groups = cut(JOINS, left);
      if (left <= 6) drawGroups(plot, TWELVE, groups, 10);
      else plot.points(TWELVE, { shape: "ring", size: 9 });
    } });
    const tree = createTree(context, { joins: () => JOINS, top: 38, step: 10, label: t("far"), names: (i) => String(i + 1), cut: () => store.get().height, height });
    const slider = createSlider(context, "height", { label: t("slider"), min: 1, max: 37 });
    root.append(beside("drawings", field.canvas, tree.canvas), slider.element);
    return () => {
      slider.update();
      field.plot.redraw();
      tree.plot.redraw();
    };
  },
  say({ store, t }) {
    const { height } = store.get(), n = leftAt(JOINS, height), groups = cut(JOINS, n);
    return n === 1 ? t("one", { height }) : t("say", { height, n, sizes: Array.from({ length: n }, (_, g) => groups.filter((own) => own === g).length).join(", ") });
  },
  goals: { three: ({ height }) => leftAt(JOINS, height) === 3 },
});
