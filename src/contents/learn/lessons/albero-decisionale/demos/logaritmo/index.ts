// The logarithm in base 2, by halving: how many times until one is left.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { element } from "../../view";

/** n, half of it, and so on, down to 1 or just under. */
function halves(n: number): number[] {
  const list = [n];
  while (list.at(-1)! > 1) list.push(list.at(-1)! / 2);
  return list;
}
export default defineDemo({
  initial: { n: 8 },
  text: {
    it: { slider: "Persone", exact: "{list}. Dimezzi {k} volte e resta 1: log₂ {n} = {k}.", one: "C’è già una persona sola: log₂ 1 = 0.", single: "{list}. Dimezzi una volta e resta 1: log₂ 2 = 1.", between: "{list}. Dopo {a} dimezzamenti resta più di 1, dopo {k} meno di 1: log₂ {n} sta in mezzo, circa {log}." },
    en: { slider: "People", exact: "{list}. Halve it {k} times and 1 is left: log₂ {n} = {k}.", one: "There is only one person already: log₂ 1 = 0.", single: "{list}. Halve it once and 1 is left: log₂ 2 = 1.", between: "{list}. After {a} halvings more than 1 is left, after {k} less than 1: log₂ {n} lies in between, about {log}." },
  },
  mount(root, context) {
    const rows = element("div", "halves"), slider = createSlider(context, "n", { label: context.t("slider"), min: 1, max: 64 });
    rows.setAttribute("aria-hidden", "true");
    root.append(rows, slider.element);
    return () => {
      const { n } = context.store.get();
      rows.replaceChildren(...Array.from({ length: 7 }, (_, i) => {
        const left = halves(n)[i];
        if (left === undefined) return element("div");
        const bar = element("i"), row = element("div", "", element("span", "", context.number(left)), bar);
        bar.style.width = `${(100 * left) / n}%`;
        row.toggleAttribute("data-under", left < 1);
        return row;
      }));
      slider.update();
    };
  },
  say(context) {
    const { n } = context.store.get(), all = halves(n), k = all.length - 1, list = all.map((left) => context.number(left)).join(" → ");
    if (n === 1) return context.t("one");
    if (all.at(-1) === 1) return context.t(k === 1 ? "single" : "exact", { list, k, n });
    return context.t("between", { list, a: k - 1, k, n, log: context.number(Math.log2(n)) });
  },
});
