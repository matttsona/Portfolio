// The line moved by hand, and the penguins the reader gets wrong with it. (Not yet a "threshold", a "model" or `t`:
// the text explains them after this.)
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { countErrors, learned, predict, x, y } from "../../model";
import { createKey, createStrip, dragThreshold, errorCount, FEW, words } from "../../view";

const LIMITS: [number, number] = [182, 224];
const least = learned(x, y).errors;

export default defineDemo({
  initial: { t: 190 },
  text: {
    it: {
      ...words.it, side: "qui rispondi Papua", slider: "Linea", say: "Linea a {t} mm: {errors} su {all}. {which}",
      adelieWrong: "Adelia a destra della linea: {list}.", gentooWrong: "Papua a sinistra: {list}.",
    },
    en: {
      ...words.en, side: "where you answer Gentoo", slider: "Line", say: "Line at {t} mm: {errors} out of {all}. {which}",
      adelieWrong: "Adélies right of the line: {list}.", gentooWrong: "Gentoos left of it: {list}.",
    },
  },
  mount(root, context) {
    const { store } = context;
    const strip = createStrip(context, { axis: FEW, penguins: () => ({ x, y }), threshold: () => store.get().t, size: [10, 13], rows: 3, mark: (t) => `${t} mm` });
    const slider = createSlider(context, "t", { label: context.t("slider"), min: LIMITS[0], max: LIMITS[1] });
    root.append(createKey(context), strip.canvas, slider.element);
    dragThreshold(strip, () => store.get().t, (t) => store.set({ t }), LIMITS);
    return () => {
      slider.update();
      strip.plot.redraw();
    };
  },
  say(context) {
    const { store, t: text } = context, { t } = store.get();
    const which = ([["adelieWrong", 0], ["gentooWrong", 1]] as const).map(([key, species]) => {
      const list = x.filter((length, i) => y[i] === species && predict(length, t) !== species);
      return list.length ? text(key, { list: list.join(", ") }) : "";
    });
    return text("say", { t, errors: errorCount(context, countErrors(x, y, t)), all: x.length, which: which.filter(Boolean).join(" ") }).trim();
  },
  goals: { best: ({ t }) => countErrors(x, y, t) === least },
});
