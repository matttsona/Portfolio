// Ten days and a line that gets more and more columns, the powers of the temperature: it learns the ten days better and better.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { type Fit, first, judge, learn, POWERS, TEN_DAYS } from "../../samples";
import { amount, createDays, dayWords, element, tall } from "../../view";

const FITS: Fit[] = Array.from({ length: POWERS }, (_, i) => learn(first(TEN_DAYS.seen, i + 1), "squares", 0));
const errors = FITS.map((fit, i) => ({ seen: judge(fit, first(TEN_DAYS.seen, i + 1)), rest: judge(fit, first(TEN_DAYS.rest, i + 1)) }));
const least = errors.reduce((best, { rest }, i) => (rest < errors[best].rest ? i : best), 0) + 1;

export default defineDemo({
  initial: { columns: 1 },
  text: {
    it: { ...dayWords.it, columns: "Colonne", weights: "Pesi: {list}.", say: "Errore sui 10 giorni visti: {seen}. Sui 229 nuovi: {rest}. Peso più grande, senza segno: {weight}." },
    en: { ...dayWords.en, columns: "Columns", weights: "Weights: {list}.", say: "Error on the 10 days seen: {seen}. On the 229 new ones: {rest}. Largest weight, sign aside: {weight}." },
  },
  mount(root, context) {
    const { store, t, more, locale } = context;
    const { canvas, plot } = createDays(context, { labels: { degrees: t("degrees"), bikes: t("bikes") }, height: () => tall(context, 220), curves: () => [{ fit: FITS[store.get().columns - 1] }] });
    const slider = createSlider(context, "columns", { label: t("columns"), min: 1, max: POWERS }), weights = element("p", "weights");
    root.append(slider.element, canvas);
    more.append(weights);
    return () => {
      slider.update();
      weights.textContent = t("weights", { list: FITS[store.get().columns - 1].w.map((w) => amount(w, locale)).join("; ") });
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const { columns } = store.get(), { seen, rest } = errors[columns - 1];
    return t("say", { seen: amount(seen, locale), rest: amount(rest, locale), weight: amount(Math.max(...FITS[columns - 1].w.map(Math.abs)), locale) });
  },
  goals: { least: ({ columns }) => columns === least },
});
