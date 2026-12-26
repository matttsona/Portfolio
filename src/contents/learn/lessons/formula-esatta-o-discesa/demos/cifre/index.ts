// Two columns more and more alike: the exact ways lose digits, the descent takes more steps.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { formatNumber, type Locale } from "@/scripts/learn/kit/format";
import { createPlot } from "@/scripts/learn/kit/plot";
import { twins, valley } from "../../samples";
import { box, createCanvas, element, many, tall } from "../../view";

const DIGITS = 16, FINE = 1000, known = new Map<string, ReturnType<typeof valley>>();
/** What the 101 draws give, worked out once. */
function here({ near, unit }: { near: number; unit: string }) {
  const key = `${near} ${unit}`, all = known.get(key) ?? valley(10 ** -near, unit === "fine" ? FINE : 1);
  known.set(key, all);
  return all;
}
/** So many steps in words: billions of them have a name, more than that only "more than". */
function stepsIn({ t, locale }: { t(key: "steps" | "millions" | "more", values?: { n: string }): string; locale: Locale }, steps: number): string {
  return steps >= 1e12 ? t("more") : t(steps >= 1e6 ? "millions" : "steps", { n: many(steps, locale) });
}

export default defineDemo({
  initial: { near: 0, unit: "same" },
  text: {
    it: {
      near: "Differenza", unit: "Colonna 2", same: "Com’è", fine: "× 1000", first: "colonna 1", second: "colonna 2",
      formula: "Formula, dalle somme", angles: "Angoli retti", descent: "Discesa", digit: "1 cifra giusta", digits: "{n} cifre giuste", steps: "{n} passi", millions: "{n} di passi", more: "più di mille miliardi di passi",
      say: "Condizionamento: {condition}. Cifre giuste: {formula} dalle somme, {angles} con gli angoli retti. La discesa arriva a 3 cifre dopo {steps}.",
    },
    en: {
      near: "Difference", unit: "Column 2", same: "As it is", fine: "× 1000", first: "column 1", second: "column 2",
      formula: "Formula, from the sums", angles: "Right angles", descent: "Descent", digit: "1 right digit", digits: "{n} right digits", steps: "{n} steps", millions: "{n} steps", more: "more than a thousand billion steps",
      say: "Condition number: {condition}. Right digits: {formula} from the sums, {angles} with right angles. The descent gets to 3 digits after {steps}.",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context, canvas = createCanvas(), scale = () => (store.get().unit === "fine" ? FINE : 1);
    const plot = createPlot(canvas, {
      x: { min: -3, max: 3, step: 1, label: t("first") }, y: () => ({ min: -4 * scale(), max: 4 * scale(), step: 2 * scale(), label: t("second") }), height: () => tall(context, 540, 130, 260),
      paint(plot) {
        plot.axes();
        plot.points(twins(10 ** -store.get().near, scale(), 1).rows.map(([x, y]) => ({ x, y })), { size: 8, packed: true });
      },
    }, context);
    const near = createSlider(context, "near", { label: t("near"), min: 0, max: 8, show: (k) => formatNumber(10 ** -k, locale, 8) });
    const unit = createChoice(context, "unit", { label: t("unit"), options: (["same", "fine"] as const).map((value) => ({ value, text: t(value) })) });
    const ways = (["formula", "angles", "descent"] as const).map((way) => {
      const cells = way === "descent" ? [] : Array.from({ length: DIGITS }, () => element("i")), said = element("b"), strip = box("digits", ...cells);
      strip.setAttribute("aria-hidden", "true");
      return { way, cells, said, element: box("way", box("way-name", element("span", "", t(way)), said), ...(cells.length ? [strip] : [])) };
    });
    root.append(box("knobs", near.element, unit.element), box("valley", canvas, box("ways", ...ways.map(({ element }) => element))));
    return () => {
      near.update();
      unit.update();
      plot.redraw();
      const all = here(store.get());
      for (const { way, cells, said } of ways) {
        if (way === "descent") said.textContent = stepsIn(context, all.steps);
        else {
          said.textContent = t(Math.floor(all[way]) === 1 ? "digit" : "digits", { n: Math.floor(all[way]) });
          cells.forEach((cell, i) => cell.toggleAttribute("data-right", i < Math.floor(all[way])));
        }
      }
    };
  },
  say({ store, t, locale }) {
    const { condition, formula, angles, steps } = here(store.get());
    return t("say", { condition: condition < 10 ? formatNumber(condition, locale, 1) : many(Number(condition.toPrecision(2)), locale), formula: Math.floor(formula), angles: Math.floor(angles), steps: stepsIn({ t, locale }, steps) });
  },
  goals: {
    /** Millions of steps, and the formula loses nothing. */
    narrow: ({ near, unit }) => here({ near, unit }).steps > 1e6 && here({ near, unit }).formula > 14,
  },
});
