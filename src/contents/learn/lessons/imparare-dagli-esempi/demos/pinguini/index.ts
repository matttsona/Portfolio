// 64 thresholds on the flippers, chosen on a sample: the errors seen, the true ones, and the band the promise allows.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { margin } from "../../model";
import { chosen, drawn, errors, THRESHOLDS, TRUE_ERRORS } from "../../samples";
import { createCanvas, createLineKey, tall } from "../../view";

type State = { notch: number; draw: number; from: string };
const SIZES = [10, 20, 50, 100, 200, 500, 1000], ISLAND = "Torgersen", RISK = 0.05;
const FROM = THRESHOLDS[0], TO = THRESHOLDS.at(-1)!;
const allowed = ({ notch }: State) => margin(SIZES[notch], THRESHOLDS.length, RISK);
const seenIn = ({ notch, draw, from }: State) => errors(drawn(SIZES[notch], draw, from === "all" ? undefined : ISLAND));

export default defineDemo({
  initial: { notch: 3, draw: 1, from: "all" },
  text: {
    it: {
      size: "Pinguini nel campione", draw: "Sorteggio", from: "Da dove vengono", all: "Tre isole", one: "Torgersen", x: "soglia, mm", y: "errori, %", real: "errore vero", seen: "errore visto", band: "dove la promessa lo aspetta",
      say: "Vince la soglia {t} mm: errore visto {seen}%, errore vero {real}%. Le due linee si allontanano al massimo di {worst} punti. La promessa: non più di {allowed}.", broken: "Non è mantenuta.",
    },
    en: {
      size: "Penguins in the sample", draw: "Draw", from: "Where they come from", all: "Three islands", one: "Torgersen", x: "threshold, mm", y: "errors, %", real: "true error", seen: "error seen", band: "where the promise expects it",
      say: "The threshold {t} mm wins: error seen {seen}%, true error {real}%. The two lines are {worst} points apart at most. The promise: no more than {allowed}.", broken: "It is not kept.",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createCanvas(context, {
      x: { min: FROM, max: TO, step: 10, label: t("x") }, y: { min: 0, max: 100, step: 25, label: t("y") }, padding: { top: 26, right: 14, bottom: 38, left: 38 }, height: () => tall(context, 400, 180, 300),
      paint(plot) {
        const state = store.get(), seen = seenIn(state), { best } = chosen(seen), band = allowed(state), x = THRESHOLDS[best];
        THRESHOLDS.forEach((t, i) => plot.region({ x0: Math.max(FROM, t - 0.5), x1: Math.min(TO, t + 0.5), y0: 100 * Math.max(0, TRUE_ERRORS[i] - band), y1: 100 * Math.min(1, TRUE_ERRORS[i] + band) }, { level: 0.125 }));
        plot.axes();
        plot.line(THRESHOLDS.map((x, i) => ({ x, y: 100 * TRUE_ERRORS[i] })));
        plot.line(THRESHOLDS.map((x, i) => ({ x, y: 100 * seen[i] })), { dashed: true });
        plot.points([{ x, y: 100 * TRUE_ERRORS[best] }], { size: 9 });
        plot.points([{ x, y: 100 * seen[best] }], { shape: "ring", size: 11 });
      },
    });
    const sliders = [
      createSlider(context, "notch", { label: t("size"), min: 0, max: SIZES.length - 1, show: (notch) => String(SIZES[notch]) }),
      createSlider(context, "draw", { label: t("draw"), min: 1, max: 20 }),
    ];
    const choice = createChoice(context, "from", { label: t("from"), options: [{ value: "all", text: t("all") }, { value: "one", text: t("one") }] });
    root.append(...sliders.map(({ element }) => element), choice.element, createLineKey([["line", t("real")], ["dashes", t("seen")]], t("band")), canvas);
    return () => {
      for (const slider of sliders) slider.update();
      choice.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const state = store.get(), seen = seenIn(state), { best, worst } = chosen(seen), band = allowed(state);
    const said = t("say", { t: THRESHOLDS[best], seen: number(100 * seen[best], 1), real: number(100 * TRUE_ERRORS[best], 1), worst: number(100 * worst, 1), allowed: number(100 * band, 1) });
    return worst > band ? `${said} ${t("broken")}` : said;
  },
  goals: {
    fooled(state) {
      const seen = seenIn(state), { best } = chosen(seen);
      return state.from === "all" && seen[best] === 0 && TRUE_ERRORS[best] > 0.1;
    },
  },
});
