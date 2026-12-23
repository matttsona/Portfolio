// The Gini index as a share of pairs: take one person, then one again among all; the ink is on the pairs whose labels
// differ. The same number comes out of the calculation beside it.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { formatResult } from "@/scripts/learn/kit/format";
import { gini } from "@/scripts/learn/kit/trees/tree";
import { createKey, element, words } from "../../view";

const group = ({ s, d }: Readonly<{ s: number; d: number }>) => Array.from({ length: s + d }, (_, i) => ({ x: [], y: i < s ? 1 : 0 }));

export default defineDemo({
  initial: { s: 5, d: 1 },
  accepts: ({ s, d }) => s + d > 0,
  text: {
    it: {
      ...words.it, sLabel: "Sopravvissuti", dLabel: "Morti", differ: "■ due etichette diverse", pairs: "Coppie diverse: {k} su {n} × {n} = {all}",
      calc: "G = 1 − ({s}/{n})² − ({d}/{n})²", more: "= 1 − {ss}/{all} − {dd}/{all}", result: "= {k}/{all} {g}", say: "{count}: indice di Gini {g}. {what}",
      pure: "Tutti con la stessa etichetta: nessuna coppia è diversa.", half: "Metà e metà: è il massimo.", mixed: "",
    },
    en: {
      ...words.en, sLabel: "Survived", dLabel: "Died", differ: "■ two different labels", pairs: "Pairs that differ: {k} out of {n} × {n} = {all}",
      calc: "G = 1 − ({s}/{n})² − ({d}/{n})²", more: "= 1 − {ss}/{all} − {dd}/{all}", result: "= {k}/{all} {g}", say: "{count}: Gini index {g}. {what}",
      pure: "All with the same label: no pair differs.", half: "Half and half: this is the highest value.", mixed: "",
    },
  },
  mount(root, context) {
    const { store, t: text } = context;
    const grid = element("div", "grid"), sums = element("p", "sums"), pairs = element("div", "pairs", grid, sums);
    pairs.setAttribute("aria-hidden", "true");
    const key = createKey(context);
    key.append(element("span", "", text("differ")));
    const sliders = [createSlider(context, "s", { label: text("sLabel"), min: 0, max: 8, symbol: "p" }), createSlider(context, "d", { label: text("dLabel"), min: 0, max: 8, symbol: "q" })];
    root.append(key, pairs, ...sliders.map((slider) => element("div", "inline", slider.element)));
    return () => {
      const { s, d } = store.get(), people = group(store.get()), n = s + d, g = gini(people), all = n * n, k = 2 * s * d;
      grid.style.gridTemplateColumns = `repeat(${n + 1}, minmax(0, 1fr))`;
      const head = (y: number) => element("i", "head", element("i", y ? "person survived" : "person died"));
      grid.replaceChildren(element("i", "corner"), ...people.map(({ y }) => head(y)), ...people.flatMap((a) => [head(a.y), ...people.map((b) => element("i", a.y === b.y ? "" : "different"))]));
      sums.replaceChildren(text("pairs", { k, n, all }), element("br"), text("calc", { s, d, n }), element("br"), text("more", { ss: s * s, dd: d * d, all }), element("br"), element("b", "", text("result", { k, all, g: formatResult(g, context.locale, 3) })));
      for (const slider of sliders) slider.update();
    };
  },
  say(context) {
    const { s, d } = context.store.get(), text = context.t, g = gini(group(context.store.get()));
    const count = text("both", { s: s === 1 ? text("oneSurvived") : text("manySurvived", { n: s }), d: d === 1 ? text("oneDied") : text("manyDied", { n: d }) });
    return text("say", { count: count.charAt(0).toUpperCase() + count.slice(1), g: context.number(g, 3), what: text(s === 0 || d === 0 ? "pure" : s === d ? "half" : "mixed") }).trim();
  },
  goals: { ten: ({ s, d }) => s + d === 10 && Math.abs(2 * s * d / 100 - 0.32) < 1e-9 },
});
