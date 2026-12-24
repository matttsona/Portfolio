// The same points for all four methods, side by side.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { look, two } from "../../results";
import { METHODS } from "../../runs";
import { SHAPES, type Shape } from "../../shapes";
import { createField, drawGroups, element, isWide, share, words } from "../../view";

export default defineDemo({
  initial: { shape: "round" },
  text: {
    it: { ...words.it, shape: "Punti", say: "Voto corretto. {list}.", one: "{name} {score}" },
    en: { ...words.en, shape: "Points", say: "Adjusted score. {list}.", one: "{name} {score}" },
  },
  mount(root, context) {
    const { store, t, number } = context, panels = element("div", "panels");
    const height = () => (isWide() ? share(context, 300, 160, 230) : share(context, 380, 230, 340) / 2);
    const all = METHODS.map((method, m) => {
      const box = element("div"), name = element("p"), score = element("b");
      const { canvas, plot } = createField(context, height, (plot) => drawGroups(plot, SHAPES[store.get().shape as Shape].points, look(store.get().shape).rows[m].groups, 5));
      name.append(element("span", "", t(method)), score);
      box.append(canvas, name);
      panels.append(box);
      return { plot, score };
    });
    const shape = createChoice(context, "shape", { label: t("shape"), options: (Object.keys(SHAPES) as Shape[]).map((value) => ({ value, text: t(value) })) });
    root.append(panels, shape.element);
    return () => {
      shape.update();
      const { rows } = look(store.get().shape);
      all.forEach(({ plot, score }, m) => {
        score.textContent = number(two(rows[m].score));
        plot.redraw();
      });
    };
  },
  say: ({ store, t, number }) => t("say", { list: look(store.get().shape).rows.map(({ method, score }) => t("one", { name: t(method), score: number(two(score)) })).join(", ") }),
  goals: { nobody: ({ shape }) => look(shape).rows.every(({ score }) => score < 0.5) },
});
