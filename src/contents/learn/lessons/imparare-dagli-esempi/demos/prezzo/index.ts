// The price of choosing: the same promise for one rule and for many, and how many examples bring it under the risk.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { needed, promise } from "../../model";
import { createCanvas, createLineKey, tall } from "../../view";

type State = { power: number; gap: number; risk: number };
const MOST = 4000;
const examples = ({ gap, risk }: State, rules: number) => needed(gap / 100, rules, risk / 100);

export default defineDemo({
  initial: { power: 0, gap: 5, risk: 5 },
  text: {
    it: {
      rules: "Regole fra cui scegli", gap: "Distanza tollerata", risk: "Rischio accettato", points: "{n} punti", x: "esempi", y: "campioni che ingannano, al massimo %", all: "tutte le regole", alone: "una sola",
      one: "Con una regola sola servono {n} esempi.", say: "Con {rules} regole servono {n} esempi. Con una sola ne bastavano {one}.",
    },
    en: {
      rules: "Rules to choose from", gap: "Distance allowed", risk: "Risk accepted", points: "{n} points", x: "examples", y: "samples that mislead, % at most", all: "all the rules", alone: "one alone",
      one: "With one rule alone you need {n} examples.", say: "With {rules} rules you need {n} examples. With one alone {one} were enough.",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context, whole = new Intl.NumberFormat(locale);
    const curve = (rules: number) => Array.from({ length: 401 }, (_, i) => (MOST * i) / 400).map((x) => ({ x, y: 100 * promise(x, store.get().gap / 100, rules) }));
    const { canvas, plot } = createCanvas(context, {
      x: { min: 0, max: MOST, step: 1000, label: t("x") }, y: { min: 0, max: 108, step: 25, label: t("y") }, padding: { top: 26, right: 14, bottom: 38, left: 38 }, height: () => tall(context, 370, 180, 300),
      paint(plot) {
        const state = store.get(), rules = 10 ** state.power, n = examples(state, rules);
        plot.axes();
        plot.line([{ x: 0, y: state.risk }, { x: MOST, y: state.risk }], { thin: true, symbol: "risk" });
        if (state.power) plot.line(curve(1), { dashed: true });
        plot.line(curve(rules));
        plot.line([{ x: n, y: 0 }, { x: n, y: state.risk + 16 }], { thin: true });
        plot.points([{ x: n, y: state.risk }], { size: 10 });
        plot.text(whole.format(n), { x: n, y: state.risk + 16 }, { dy: -6 });
      },
    });
    const sliders = [
      createSlider(context, "power", { label: t("rules"), min: 0, max: 6, symbol: "rules", show: (power) => whole.format(10 ** power) }),
      createSlider(context, "gap", { label: t("gap"), min: 5, max: 20, symbol: "gap", show: (n) => t("points", { n }) }),
      createSlider(context, "risk", { label: t("risk"), min: 1, max: 20, symbol: "risk", show: (n) => `${n}%` }),
    ];
    root.append(...sliders.map(({ element }) => element), createLineKey([["line", t("all")], ["dashes", t("alone")]]), canvas);
    return () => {
      for (const slider of sliders) slider.update();
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const state = store.get(), whole = new Intl.NumberFormat(locale), one = whole.format(examples(state, 1));
    return state.power ? t("say", { rules: whole.format(10 ** state.power), n: whole.format(examples(state, 10 ** state.power)), one }) : t("one", { n: one });
  },
  goals: { most: (state) => state.gap === 5 && state.risk === 5 && examples(state, 10 ** state.power) <= 3000 && examples(state, 10 ** (state.power + 1)) > 3000 },
});
