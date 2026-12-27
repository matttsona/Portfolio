// The same penguins written in three ways: the first direction goes after the column with the largest numbers, until all
// four are on one scale.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { column, directions, facing, spread, tableOf, total, WRITTEN } from "../../samples";
import { element } from "../../view";

type Way = keyof typeof WRITTEN;
const WAYS = ["grams", "kilos", "common"] as const, NAMES = ["bill", "depth", "flipper", "mass"] as const, FLIPPER = 2;
const found = Object.fromEntries(WAYS.map((way) => {
  const all = directions(tableOf(WRITTEN[way]));
  return [way, { variances: NAMES.map((_, j) => spread(column(WRITTEN[way], j)) ** 2), weights: facing(all[0], FLIPPER).weights, share: all[0].held / total(all) }];
})) as Record<Way, { variances: number[]; weights: number[]; share: number }>;

export default defineDemo({
  initial: { way: "grams" as string },
  text: {
    it: {
      way: "Come è scritta la tabella", grams: "massa in g", kilos: "massa in kg", common: "scala comune", measure: "misura", variance: "varianza", weight: "peso",
      bill: "lunghezza del becco", depth: "profondità del becco", flipper: "pinna", mass: "massa", say: "La prima direzione tiene il {share}% della varianza. Il peso più grande è {weight}: {name}.",
    },
    en: {
      way: "How the table is written", grams: "mass in g", kilos: "mass in kg", common: "common scale", measure: "measure", variance: "variance", weight: "weight",
      bill: "bill length", depth: "bill depth", flipper: "flipper", mass: "mass", say: "The first direction holds {share}% of the variance. The largest weight is {weight}: {name}.",
    },
  },
  mount(root, context) {
    const { store, t, number, locale } = context, whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }), table = element("table", "weights"), head = element("thead"), names = element("tr"), body = element("tbody");
    const heading = (text: string, scope: string) => {
      const cell = element("th", "", text);
      cell.scope = scope;
      return cell;
    };
    names.append(...(["measure", "variance", "weight"] as const).map((key) => heading(t(key), "col")));
    head.append(names);
    const rows = NAMES.map((name) => {
      const line = element("tr"), variance = element("td"), cell = element("td"), weight = element("span"), bar = element("i");
      cell.append(weight, bar);
      line.append(heading(t(name), "row"), variance, cell);
      body.append(line);
      return { variance, weight, bar };
    });
    table.append(head, body);
    const choice = createChoice(context, "way", { label: t("way"), options: WAYS.map((value) => ({ value, text: t(value) })) });
    root.append(table, choice.element);
    return () => {
      const { variances, weights } = found[store.get().way as Way];
      choice.update();
      rows.forEach(({ variance, weight, bar }, j) => {
        variance.textContent = variances[j] < 1000 ? number(variances[j], 2) : whole.format(variances[j]);
        weight.textContent = number(weights[j], 3);
        bar.style.width = `${100 * Math.abs(weights[j])}%`;
      });
    };
  },
  say({ store, t, number }) {
    const { weights, share } = found[store.get().way as Way], most = weights.reduce((best, weight, j) => (Math.abs(weight) > Math.abs(weights[best]) ? j : best), 0);
    return t("say", { share: number(100 * share, 2), weight: number(weights[most], 3), name: t(NAMES[most]) });
  },
});
