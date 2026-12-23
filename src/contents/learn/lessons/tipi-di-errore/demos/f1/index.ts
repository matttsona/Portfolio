// F1 beside the plain average of the two measures: the reader moves both.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { f1Of } from "../../model";
import { element } from "../../view";

export default defineDemo({
  initial: { p: 100, r: 10 },
  text: {
    it: { p: "Precisione, %", r: "Richiamo, %", precision: "Precisione", recall: "Richiamo", mean: "Media semplice", f1: "F1", say: "2 × {p} × {r} / ({p} + {r}) = {top} / {bottom} {=f1}. F1 è il {f1}%, la media semplice il {mean}%." },
    en: { p: "Precision, %", r: "Recall, %", precision: "Precision", recall: "Recall", mean: "Plain average", f1: "F1", say: "2 × {p} × {r} / ({p} + {r}) = {top} / {bottom} {=f1}. F1 is {f1}%, the plain average {mean}%." },
  },
  mount(root, context) {
    const { store, t: text, number } = context, table = element("div", "bars");
    const bars = (["precision", "recall", "mean", "f1"] as const).map((word) => {
      const bar = element("i", word === "f1" ? "strong" : ""), value = element("b");
      table.append(element("span", "", text(word)), bar, value);
      return { bar, value };
    });
    const sliders = (["p", "r"] as const).map((key) => createSlider(context, key, { label: text(key), min: 1, max: 100 }));
    root.append(table, ...sliders.map(({ element }) => element));
    return () => {
      const { p, r } = store.get();
      [p, r, (p + r) / 2, f1Of(p, r)].forEach((value, i) => {
        bars[i].bar.style.setProperty("--value", String(value));
        bars[i].value.textContent = `${number(value, 1)}%`;
      });
      sliders.forEach(({ update }) => update());
    };
  },
  say({ store, t: text }) {
    const { p, r } = store.get();
    return text("say", { p, r, top: 2 * p * r, bottom: p + r, f1: Math.round(f1Of(p, r) * 10) / 10, mean: (p + r) / 2 });
  },
  goals: { half: ({ p, r }) => p === 100 && f1Of(p, r) >= 50 },
});
