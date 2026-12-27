// The real libraries on the two tables: every draw is a point, and one can be followed across the five.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { beats, DRAWS, errorsOf, middle, type Mode, ranked, type Table, WAYS, wins } from "../../race";
import { box, createCanvas, createTable, tall } from "../../view";

const RANGE = { rent: { min: 330, max: 430, step: 25 }, plant: { min: 2.9, max: 4.1, step: 0.2 } };

export default defineDemo({
  initial: { table: "rent", mode: "default", draw: 0 },
  text: {
    it: {
      table: "Dati", rent: "Affitti", plant: "Centrale", mode: "Impostazioni", default: "Di partenza", tuned: "Scelte", draw: "Sorteggio", every: "tutti",
      xgboost: "XGBoost", lightgbm: "LightGBM", catboost: "CatBoost", sklearn: "scikit-learn", ours: "il nostro", errorrent: "errore ($)", errorplant: "errore (MW)",
      say: "Tutti i sorteggi. A metà classifica: {first} {a}, poi {second} {b}. Nei sorteggi {first} batte {second} {times} volte su {all}.",
      one: "Sorteggio {draw}: {list}.", title: "I {all} sorteggi", library: "Programma", middle: "Mediana", spread: "Dal – al", wins: "Primo",
    },
    en: {
      table: "Data", rent: "Rents", plant: "Plant", mode: "Settings", default: "Default", tuned: "Chosen", draw: "Draw", every: "all",
      xgboost: "XGBoost", lightgbm: "LightGBM", catboost: "CatBoost", sklearn: "scikit-learn", ours: "ours", errorrent: "error ($)", errorplant: "error (MW)",
      say: "All the draws. Medians: {first} {a}, then {second} {b}. Draw by draw, {first} beats {second} {times} times out of {all}.",
      one: "Draw {draw}: {list}.", title: "The {all} draws", library: "Program", middle: "Median", spread: "From – to", wins: "First",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = createCanvas();
    const here = () => errorsOf(store.get().table as Table, store.get().mode as Mode), digits = () => (store.get().table === "rent" ? 0 : 2);
    const plot = createPlot(canvas, {
      x: () => ({ ...RANGE[store.get().table as Table], label: t(store.get().table === "rent" ? "errorrent" : "errorplant") }), y: { min: -4.5, max: 0.5, step: 0 }, height: () => tall(context, 360, 170, 260), padding: { left: 92, right: 12, top: 6, bottom: 42 },
      paint(plot) {
        const errors = here(), { draw } = store.get();
        plot.axes();
        WAYS.forEach((way, row) => {
          const left = RANGE[store.get().table as Table].min, half = middle(errors[way]);
          plot.text(t(way), { x: left, y: -row }, { align: "right", dy: 4 });
          plot.points(errors[way].map((x) => ({ x, y: -row })), { size: 7, shape: "ring", quiet: true });
          plot.line([{ x: half, y: -row - 0.35 }, { x: half, y: -row + 0.35 }]);
        });
        if (draw) {
          const path = WAYS.map((way, row) => ({ x: errors[way][draw - 1], y: -row }));
          plot.line(path, { thin: true });
          plot.points(path, { size: 9 });
        }
      },
    }, context);
    const choices = [
      createChoice(context, "table", { label: t("table"), options: (["rent", "plant"] as const).map((value) => ({ value, text: t(value) })) }),
      createChoice(context, "mode", { label: t("mode"), options: (["default", "tuned"] as const).map((value) => ({ value, text: t(value) })) }),
    ];
    const slider = createSlider(context, "draw", { label: t("draw"), min: 0, max: DRAWS, show: (draw) => (draw ? String(draw) : t("every")) });
    const table = createTable(t("title", { all: DRAWS }), [t("library"), t("middle"), t("spread"), t("wins")]);
    root.append(box("count-choices", ...choices.map(({ element }) => element)), slider.element, canvas);
    context.more.append(table.element);
    return () => {
      const errors = here(), short = (value: number) => number(value, digits());
      for (const control of [...choices, slider]) control.update();
      plot.redraw();
      table.update(WAYS.map((way) => [t(way), short(middle(errors[way])), `${short(Math.min(...errors[way]))} – ${short(Math.max(...errors[way]))}`, String(wins(errors, way))]));
    };
  },
  say({ store, t, number }) {
    const { table, mode, draw } = store.get(), errors = errorsOf(table as Table, mode as Mode), short = (value: number) => number(value, table === "rent" ? 0 : 2);
    if (draw) return t("one", { draw, list: ranked(errors, draw - 1).map(({ way, error }) => `${t(way)} ${short(error)}`).join(", ") });
    const [first, second] = ranked(errors);
    return t("say", { first: t(first.way), a: short(first.error), second: t(second.way), b: short(second.error), times: beats(errors, first.way, second.way), all: DRAWS });
  },
  goals: {
    /** A draw in which the one with the lowest median is not among the first two. */
    flip: ({ table, mode, draw }) => {
      if (!draw) return false;
      const errors = errorsOf(table as Table, mode as Mode);
      return ranked(errors, draw - 1).findIndex(({ way }) => way === ranked(errors)[0].way) > 1;
    },
  },
});
