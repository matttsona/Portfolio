// Two columns more and more alike: the exact ways lose digits, the descent takes more steps.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { formatNumber } from "@/scripts/learn/kit/format";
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

export default defineDemo({
  initial: { near: 0, unit: "same" },
  text: {
    it: {
      near: "Differenza", unit: "Unità", same: "La stessa", fine: "Mille volte più piccola", first: "colonna 1", second: "colonna 2",
      formula: "Formula, dalle somme", angles: "Angoli retti", descent: "Discesa", digits: "{n} cifre giuste", steps: "{n} passi", more: "più di mille miliardi di passi",
      say: "Numero di condizionamento {condition}. Su 16 cifre, la formula ne tiene {formula}, gli angoli retti {angles}. La discesa arriva a 3 cifre dopo {steps}.",
    },
    en: {
      near: "Difference", unit: "Unit", same: "The same", fine: "A thousand times smaller", first: "column 1", second: "column 2",
      formula: "Formula, from the sums", angles: "Right angles", descent: "Descent", digits: "{n} right digits", steps: "{n} steps", more: "more than a thousand billion steps",
      say: "Condition number {condition}. Of 16 digits, the formula keeps {formula}, the right angles {angles}. The descent gets to 3 digits after {steps}.",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context, canvas = createCanvas(), scale = () => (store.get().unit === "fine" ? FINE : 1);
    const plot = createPlot(canvas, {
      x: { min: -3, max: 3, step: 1, label: t("first") }, y: () => ({ min: -4 * scale(), max: 4 * scale(), step: 2 * scale(), label: t("second") }), height: () => tall(context, 400, 170, 260),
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
    root.append(box("valley-knobs", near.element, unit.element), box("valley", canvas, box("ways", ...ways.map(({ element }) => element))));
    return () => {
      near.update();
      unit.update();
      plot.redraw();
      const all = here(store.get());
      for (const { way, cells, said } of ways) {
        if (way === "descent") said.textContent = stepsIn(all.steps);
        else {
          said.textContent = t("digits", { n: Math.floor(all[way]) });
          cells.forEach((cell, i) => cell.toggleAttribute("data-right", i < Math.floor(all[way])));
        }
      }
    };
    function stepsIn(steps: number): string {
      return steps >= 1e12 ? t("more") : t("steps", { n: many(steps, locale) });
    }
  },
  say({ store, t, locale }) {
    const { condition, formula, angles, steps } = here(store.get());
    return t("say", { condition: condition < 10 ? formatNumber(condition, locale, 1) : many(Number(condition.toPrecision(2)), locale), formula: Math.floor(formula), angles: Math.floor(angles), steps: steps >= 1e12 ? t("more") : t("steps", { n: many(steps, locale) }) });
  },
  goals: {
    /** Millions of steps, and the formula loses nothing. */
    narrow: ({ near, unit }) => here({ near, unit }).steps > 1e6 && here({ near, unit }).formula > 14,
  },
});
