// Two groups made on purpose, and four ways to say how far apart two groups are: which one finds them.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { agreement, SHAPES, type Shape } from "../../shapes";
import { climbFast, cut, table, type Link } from "../../tree";
import { createField, drawGroups, isWide, SQUARE, words } from "../../view";

const LINKS: Link[] = ["nearest", "farthest", "average", "ward"];
const kept = new Map<string, { groups: number[]; right: number }>();
function found({ shape, link }: Readonly<{ shape: string; link: string }>) {
  const key = `${shape}-${link}`, { points, made } = SHAPES[shape as Shape];
  if (!kept.has(key)) {
    const groups = cut(climbFast(table(points), link as Link), 2);
    kept.set(key, { groups, right: agreement(groups, made) });
  }
  return kept.get(key)!;
}

export default defineDemo({
  initial: { shape: "strips", link: "average" },
  text: {
    it: { ...words.it, shape: "Forma", strips: "Strisce", ring: "Anello", bridge: "Ponte", link: "Distanza fra gruppi", say: "Due gruppi, di {a} e {b} punti. Con il gruppo giusto: {right} su {all}." },
    en: { ...words.en, shape: "Shape", strips: "Strips", ring: "Ring", bridge: "Bridge", link: "Distance between groups", say: "Two groups, of {a} and {b} points. With the right group: {right} out of {all}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const field = createField(context, { box: SQUARE, height: () => Math.max(190, Math.min(380, context.room() - (isWide() ? 280 : 400))), paint: (plot) => drawGroups(plot, SHAPES[store.get().shape as Shape].points, found(store.get()).groups, 7) });
    const shape = createChoice(context, "shape", { label: t("shape"), options: (["strips", "ring", "bridge"] as const).map((value) => ({ value, text: t(value) })) });
    const link = createChoice(context, "link", { label: t("link"), options: LINKS.map((value) => ({ value, text: t(value) })) });
    root.append(field.canvas, shape.element, link.element);
    return () => {
      shape.update();
      link.update();
      field.plot.redraw();
    };
  },
  say({ store, t }) {
    const { groups, right } = found(store.get()), a = groups.filter((g) => g === 0).length;
    return t("say", { a, b: groups.length - a, right, all: groups.length });
  },
  goals: { strips: (state) => state.shape === "strips" && found(state).right === 160 },
});
