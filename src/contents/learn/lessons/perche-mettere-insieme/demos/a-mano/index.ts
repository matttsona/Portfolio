// A real day, three models and their average: the reader moves the three answers and sees the squared errors.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { answers, parts, truth, weights } from "../../model";
import { createAnswers, element, NAMES } from "../../view";

interface State {
  line: number;
  neighbours: number;
  tree: number;
}
const KEYS = ["line", "neighbours", "tree"] as const, [line, neighbours, tree] = answers;
const partsOf = (state: Readonly<State>) => parts(KEYS.map((key) => state[key]), weights, truth);

export default defineDemo({
  initial: { line, neighbours, tree },
  text: {
    it: { average: "media", bikes: "bici, migliaia", truth: "vere", say: "Media: {average}. Il suo errore al quadrato: {error}. In media, quello dei tre: {alone}. Disaccordo: {apart}.", miss: "Errore", square: "Al quadrato" },
    en: { average: "average", bikes: "bikes, thousands", truth: "true", say: "Average: {average}. Its squared error: {error}. The three’s, on average: {alone}. Disagreement: {apart}.", miss: "Error", square: "Squared" },
  },
  mount(root, context) {
    const { store, t, number, locale, more } = context, names = NAMES[locale];
    const { canvas, plot } = createAnswers(context, {
      rows: () => KEYS.map((key) => ({ name: names[key], value: store.get()[key] })), average: () => ({ name: t("average"), value: partsOf(store.get()).average }),
      truth: () => truth, axis: () => ({ min: 16, max: 40, label: t("bikes"), truth: `${t("truth")} ${truth}` }),
    });
    const sliders = KEYS.map((key) => createSlider(context, key, { label: names[key], min: 16, max: 40 }));
    const table = element("table"), head = table.createTHead().insertRow(), body = table.createTBody();
    head.append(element("th"), ...["miss", "square"].map((key) => element("th", "", t(key as "miss"))));
    const cells = [...KEYS.map((key) => names[key]), t("average")].map((name) => {
      const row = body.insertRow();
      row.append(Object.assign(element("th", "", name), { scope: "row" }));
      return [row.insertCell(), row.insertCell()];
    });
    root.append(canvas, ...sliders.map(({ element }) => element));
    more.append(table);
    return () => {
      const state = store.get(), misses = [...KEYS.map((key) => state[key]), partsOf(state).average].map((value) => value - truth);
      cells.forEach(([miss, square], i) => {
        miss.textContent = number(misses[i]);
        square.textContent = number(misses[i] ** 2);
      });
      for (const slider of sliders) slider.update();
      plot.redraw();
    };
  },
  say: ({ store, t }) => t("say", { ...partsOf(store.get()) }),
  goals: {
    beaten: (state) => {
      const { error } = partsOf(state);
      return KEYS.some((key) => (state[key] - truth) ** 2 < error - 1e-9);
    },
    agreed: (state) => partsOf(state).apart < 1e-9 && partsOf(state).error > 1e-9,
  },
});
