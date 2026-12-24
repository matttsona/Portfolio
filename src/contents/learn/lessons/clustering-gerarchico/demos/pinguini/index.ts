// All the penguins, on a common scale: the top of the tree, the groups left by the cut and the species in them.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import type { Join } from "../../model";
import { ALL, SCALED, SPECIES } from "../../penguins";
import { climbFast, cut, table, type Link } from "../../tree";
import { beside, createField, createTree, drawGroups, isWide, MANY, words } from "../../view";

const LINKS: Link[] = ["ward", "average", "farthest", "nearest"];
const FAR = table(SCALED), kept = new Map<string, Join[]>();
const joinsOf = (link: string) => kept.get(link) ?? kept.set(link, climbFast(FAR, link as Link)).get(link)!;
/** Between the last join undone and the first one kept. */
const heightOf = (joins: readonly Join[], left: number) => (left === 1 ? joins.at(-1)!.height * 1.04 : (joins[joins.length - left].height + joins[joins.length - left + 1].height) / 2);
export const inGroups = (link: string, left: number) => {
  const groups = cut(joinsOf(link), left);
  return Array.from({ length: left }, (_, g) => (["A", "C", "G"] as const).map((species) => groups.filter((own, i) => own === g && SPECIES[i] === species).length));
};

export default defineDemo({
  initial: { left: 2, link: "ward" },
  text: {
    it: { ...words.it, slider: "Gruppi", link: "Distanza fra gruppi", say: "{list}. Nella specie più presente del loro gruppo: {major} pinguini su 342.", group: "Gruppo {g}: {a} Adelia, {c} antartici, {p} papua" },
    en: { ...words.en, slider: "Groups", link: "Distance between groups", say: "{list}. In the most frequent species of their group: {major} penguins out of 342.", group: "Group {g}: {a} Adélie, {c} chinstrap, {p} gentoo" },
  },
  mount(root, context) {
    const { store, t } = context, height = () => Math.max(170, Math.min(320, Math.floor((context.room() - 330) / (isWide() ? 1 : 2))));
    const field = createField(context, { box: MANY, height, paint: (plot) => drawGroups(plot, ALL, cut(joinsOf(store.get().link), store.get().left), 6) });
    const top = () => joinsOf(store.get().link).at(-1)!.height * 1.08;
    const tree = createTree(context, { joins: () => joinsOf(store.get().link), top, step: () => (top() > 12 ? 10 : top() > 2 ? 1 : 0.5), label: t("far"), cut: () => heightOf(joinsOf(store.get().link), store.get().left), height });
    const slider = createSlider(context, "left", { label: t("slider"), min: 1, max: 6 }), link = createChoice(context, "link", { label: t("link"), options: LINKS.map((value) => ({ value, text: t(value) })) });
    root.append(beside("drawings", field.canvas, tree.canvas), slider.element, link.element);
    return () => {
      slider.update();
      link.update();
      field.plot.redraw();
      tree.plot.redraw();
    };
  },
  say({ store, t }) {
    const { left, link } = store.get(), rows = inGroups(link, left);
    return t("say", { list: rows.map(([a, c, p], g) => t("group", { g: g + 1, a, c, p })).join(". "), major: rows.reduce((sum, row) => sum + Math.max(...row), 0) });
  },
  goals: { species: ({ link, left }) => inGroups(link, left).reduce((sum, row) => sum + Math.max(...row), 0) === 328 && left === 3 },
});
