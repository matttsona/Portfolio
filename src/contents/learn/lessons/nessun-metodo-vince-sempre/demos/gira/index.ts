// The same stripes, turned: no distance changes, only the direction of the two measures. The tree feels it, the neighbours do not.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { createKey } from "@/scripts/learn/kit/strip";
import { nearest, type Rule, tree } from "../../methods";
import { POINTS, type Sample, turn, TURN_SEED, turned } from "../../samples";
import { createField, element, share } from "../../view";

const ANGLES = Array.from({ length: 19 }, (_, i) => 5 * i), METHODS = { tree, near: nearest(5) }, NAMES = ["tree", "near"] as const;
let scores: { tree: number; near: number }[] | undefined;
const table = () => (scores ??= ANGLES.map((degrees) => turn(degrees, TURN_SEED)));
const known = new Map<number, { sample: Sample; rules: Record<(typeof NAMES)[number], Rule> }>();
function setOf(degrees: number) {
  if (!known.has(degrees)) {
    const sample = turned(POINTS, TURN_SEED, degrees), learn = (name: (typeof NAMES)[number]) => METHODS[name](sample.rows, sample.labels);
    known.set(degrees, { sample, rules: { tree: learn("tree"), near: learn("near") } });
  }
  return known.get(degrees)!;
}

export default defineDemo({
  initial: { degrees: 0 },
  text: {
    it: { tree: "Albero", near: "Vicini", slider: "Di quanto giri i dati", degrees: "{n}°", x: "gradi", y: "indovinati, %", say: "Dati girati di {n}°. Su 100 punti nuovi l’albero ne indovina {tree}, i vicini {near}." },
    en: { tree: "Tree", near: "Neighbours", slider: "How far you turn the data", degrees: "{n}°", x: "degrees", y: "guessed, %", say: "Data turned by {n}°. Out of 100 new points the tree gets {tree} right, the neighbours {near}." },
  },
  mount(root, context) {
    const { store, t, number } = context, trio = element("div", "trio"), chart = document.createElement("canvas"), last = element("div");
    const fields = NAMES.map((name) => {
      const now = () => setOf(store.get().degrees), { canvas, plot } = createField(context, { from: -5.2, side: 10.4, inside: ([x, y]) => x * x + y * y < 25, now: () => ({ sample: now().sample, rule: now().rules[name] }) });
      const panel = element("div"), line = element("p"), score = element("b");
      line.append(element("span", "", t(name)), score);
      panel.append(canvas, line);
      trio.append(panel);
      return { name, plot, score };
    });
    chart.setAttribute("aria-hidden", "true");
    const plot = createPlot(chart, {
      x: { min: 0, max: 90, step: 30, label: t("x") }, y: { min: 70, max: 100, step: 10, label: t("y") }, padding: { top: 24, right: 12, bottom: 38, left: 38 }, height: () => (innerWidth < 768 ? 160 : share(context, 300, 200, 260)),
      paint(plot) {
        plot.axes();
        const { degrees } = store.get(), at = ANGLES.indexOf(degrees);
        for (const name of NAMES) plot.line(ANGLES.map((x, i) => ({ x, y: 100 * table()[i][name] })), { dashed: name === "near" });
        plot.points([{ x: degrees, y: 100 * table()[at].tree }], { size: 9 });
        plot.points([{ x: degrees, y: 100 * table()[at].near }], { shape: "square", size: 9 });
      },
    }, context);
    last.append(chart, createKey([{ mark: "disc", text: t("tree") }, { mark: "square", text: t("near") }]));
    trio.append(last);
    const slider = createSlider(context, "degrees", { label: t("slider"), min: 0, max: 90, step: 5, show: (n) => t("degrees", { n }) });
    root.append(trio, slider.element);
    return () => {
      const now = table()[ANGLES.indexOf(store.get().degrees)];
      slider.update();
      for (const { name, plot, score } of fields) {
        score.textContent = `${number(100 * now[name], 1)}%`;
        plot.redraw();
      }
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { degrees } = store.get(), now = table()[ANGLES.indexOf(degrees)];
    return t("say", { n: degrees, tree: number(100 * now.tree, 1), near: number(100 * now.near, 1) });
  },
  goals: { overtake: ({ degrees }) => table()[ANGLES.indexOf(degrees)].near > table()[ANGLES.indexOf(degrees)].tree },
});
