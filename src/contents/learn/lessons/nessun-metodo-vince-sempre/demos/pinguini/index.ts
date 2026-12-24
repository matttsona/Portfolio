// Real penguins, and worlds where a coin decides the species of more and more of them: the four methods end up together.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot, type Shape } from "@/scripts/learn/kit/plot";
import { createKey } from "@/scripts/learn/kit/strip";
import { cutOf, PENGUINS, RUNS, score, SHARES, speciesIn } from "../../penguins";
import { type MethodName, NAMES } from "../../samples";
import { element, share, words } from "../../view";

let table: Record<MethodName, number>[] | undefined;
/** Right in a hundred, for each share of the coin. */
const scores = () => (table ??= SHARES.map((part) => Object.fromEntries(Object.entries(score(part)).map(([name, value]) => [name, 100 * value])) as Record<MethodName, number>));
const SHAPES: Record<MethodName, Shape> = { near: "disc", cut: "square", common: "frame", opposite: "cross" };

export default defineDemo({
  initial: { share: 0 },
  text: {
    it: { ...words.it, slider: "Specie decise dalla moneta, su 100", x: "decisi dalla moneta, %", y: "indovinati, %", flipper: "pinna, mm", bill: "becco, mm", adelie: "Adelie", gentoo: "Gentoo", say: "{world} Su 100 pinguini nuovi il più simile ne indovina {near}, una soglia {cut}, la più comune {common}, il contrario {opposite}.", real: "Le specie sono quelle vere.", tossed: "La moneta decide per {share} pinguini su 100." },
    en: { ...words.en, slider: "Species decided by the coin, in 100", x: "decided by the coin, %", y: "guessed, %", flipper: "flipper, mm", bill: "bill, mm", adelie: "Adelie", gentoo: "Gentoo", say: "{world} Out of 100 new penguins, most alike gets {near} right, a threshold {cut}, most common {common}, the opposite {opposite}.", real: "The species are the true ones.", tossed: "The coin decides for {share} penguins in 100." },
  },
  mount(root, context) {
    const { store, t, number } = context, both = element("div", "pair"), lines = document.createElement("canvas"), field = document.createElement("canvas");
    for (const canvas of [lines, field]) canvas.setAttribute("aria-hidden", "true");
    const height = () => (innerWidth < 768 ? 168 : share(context, 260, 200, 300));
    const chart = createPlot(lines, {
      x: { min: 0, max: 100, step: 25, label: t("x") }, y: { min: 0, max: 100, step: 25, label: t("y") }, padding: { top: 24, right: 12, bottom: 38, left: 36 }, height,
      paint(plot) {
        plot.axes();
        const now = store.get().share, at = SHARES.indexOf(now);
        plot.line([{ x: now, y: 0 }, { x: now, y: 100 }], { dashed: true, thin: true });
        for (const name of NAMES) plot.line(SHARES.map((x, i) => ({ x, y: scores()[i][name] })), { thin: name === "common", dashed: name === "cut" });
        for (const name of NAMES) plot.points([{ x: now, y: scores()[at][name] }], { shape: SHAPES[name], size: 9 });
      },
    }, context);
    const cloud = createPlot(field, {
      x: { min: 170, max: 235, step: 20, label: t("flipper") }, y: { min: 30, max: 62, step: 10, label: t("bill") }, padding: { top: 24, right: 8, bottom: 38, left: 34 }, height,
      paint(plot) {
        const species = speciesIn(store.get().share, RUNS[0]), { column, at, above } = cutOf(species, RUNS[0]), points = PENGUINS.map(([x, y]) => ({ x, y }));
        plot.axes();
        plot.region(column ? { [above ? "y0" : "y1"]: at } : { [above ? "x0" : "x1"]: at }, { level: 0.1 });
        plot.points(points.filter((_, i) => !species[i]), { shape: "frame", size: 5, packed: true });
        plot.points(points.filter((_, i) => species[i]), { shape: "disc", size: 5, packed: true });
      },
    }, context);
    const left = element("div"), rightSide = element("div"), key = element("div");
    left.append(field, createKey([{ mark: "frame", text: t("adelie") }, { mark: "disc", text: t("gentoo") }]));
    rightSide.append(lines, key);
    both.append(left, rightSide);
    const slider = createSlider(context, "share", { label: t("slider"), min: 0, max: 100, step: 5 });
    root.append(both, slider.element);
    return () => {
      const at = SHARES.indexOf(store.get().share);
      key.replaceChildren(createKey(NAMES.map((name) => ({ mark: SHAPES[name] as "disc", text: `${t(name)} ${number(scores()[at][name], 1)}` }))));
      slider.update();
      chart.redraw();
      cloud.redraw();
    };
  },
  say({ store, t, number }) {
    const { share } = store.get(), now = scores()[SHARES.indexOf(share)];
    return t("say", { world: share ? t("tossed", { share }) : t("real"), ...Object.fromEntries(NAMES.map((name) => [name, number(now[name], 1)])) });
  },
  goals: { lose: ({ share }) => share === SHARES.find((_, i) => scores()[i].cut > scores()[i].near) },
});
