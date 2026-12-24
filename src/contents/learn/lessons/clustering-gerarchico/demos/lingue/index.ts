// Sixteen languages joined by how they write ten numbers: the tree lies on its side, so that the names can be read.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { APART, FAMILIES, LANGUAGES } from "../../languages";
import { climb, type Join, type Link } from "../../model";
import { brackets, cut, leftAt, type Point } from "../../tree";
import { words } from "../../view";

const LINKS: Link[] = ["average", "nearest", "farthest"], TREES = Object.fromEntries(LINKS.map((link) => [link, climb(APART, link)])) as Record<string, Join[]>;
/** The groups left by the cut, as lists of ids, in the order of the tree. */
export function families(link: string, height: number): string[][] {
  const joins = TREES[link], groups = cut(joins, leftAt(joins, height)), { order } = brackets(joins);
  return [...new Set(order.map((i) => groups[i]))].map((g) => order.filter((i) => groups[i] === g).map((i) => LANGUAGES[i].id));
}
const key = (groups: readonly (readonly string[])[]) => groups.map((group) => [...group].sort().join()).sort().join("|");

export default defineDemo({
  initial: { height: 0.3, link: "average" },
  text: {
    it: { ...words.it, slider: "Altezza del taglio", link: "Distanza fra gruppi", x: "distanza fra le lingue, da 0 a 1", say: "I gruppi sono {n}. {list}.", alone: "Da sole: {names}" },
    en: { ...words.en, slider: "Height of the cut", link: "Distance between groups", x: "distance between languages, from 0 to 1", say: "There are {n} groups. {list}.", alone: "On their own: {names}" },
  },
  mount(root, context) {
    const { store, t, locale } = context, canvas = document.createElement("canvas"), n = LANGUAGES.length;
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: 1, step: 0.2, label: t("x") }, y: { min: 0.3, max: n + 0.7, step: 0 }, height: () => 350, padding: { top: 4, left: 88, right: 10 },
      paint(plot) {
        const { height, link } = store.get(), { order, drawn } = brackets(TREES[link]), lay = ({ x, y }: Point) => ({ x: y, y: n + 1 - x });
        plot.axes();
        plot.line([{ x: height, y: 0.3 }, { x: height, y: n + 0.7 }], { dashed: true });
        for (const { left, right, height: far } of drawn) plot.line([left, { x: left.x, y: far }, { x: right.x, y: far }, right].map(lay), { thin: far > height });
        order.forEach((i, at) => plot.text(`${LANGUAGES[i][locale]} `, { x: 0, y: n - at }, { align: "right", dy: 4 }));
      },
    }, context);
    const slider = createSlider(context, "height", { label: t("slider"), min: 0.05, max: 1, step: 0.01 }), link = createChoice(context, "link", { label: t("link"), options: LINKS.map((value) => ({ value, text: t(value) })) });
    link.element.classList.add("long");
    root.append(canvas, slider.element, link.element);
    return () => {
      slider.update();
      link.update();
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const { height, link } = store.get(), groups = families(link, height), name = (id: string) => LANGUAGES.find((language) => language.id === id)![locale];
    const several = groups.filter((group) => group.length > 1).map((group) => group.map(name).join(", ")), alone = groups.filter((group) => group.length === 1).map(([id]) => name(id));
    return t("say", { n: groups.length, list: [...several, ...(alone.length ? [t("alone", { names: alone.join(", ") })] : [])].join(". ") });
  },
  goals: { families: ({ height, link }) => key(families(link, height)) === key(FAMILIES) },
});
