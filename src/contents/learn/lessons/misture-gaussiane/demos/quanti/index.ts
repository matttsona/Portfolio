// The penguins with 1 to 6 bells: what each number of bells costs, and how sure the groups are.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { FITS } from "../../fits";
import { SCALED, SPECIES } from "../../penguins";
import { bic, groupsOf, numbersOf, shares } from "../../plane";
import { beside, createField, drawGroups, drawHill, isWide } from "../../view";

export const LOOK = FITS.map((hills, i) => {
  const { own, total } = shares(SCALED, hills), groups = groupsOf(own);
  const species = hills.map((_, g) => (["A", "C", "G"] as const).map((one) => groups.filter((mine, j) => mine === g && SPECIES[j] === one).length));
  return { hills, own, total, groups, species, major: species.reduce((sum, row) => sum + Math.max(...row), 0), unsure: own.filter((parts) => Math.max(...parts) < 0.9).length, bic: bic(total, i + 1, SCALED.length) };
});
const LOWEST = LOOK.reduce((best, { bic }, i) => (bic < LOOK[best].bic ? i : best), 0) + 1;

export default defineDemo({
  initial: { k: 1 },
  text: {
    it: { slider: "Campane", axis: "campane", say: "{k}, con {numbers} numeri da scegliere. BIC {bic}. Nella specie più presente della loro campana: {major} pinguini su 342. Sicuri meno del 90%: {unsure}.", one: "1 campana", many: "{k} campane" },
    en: { slider: "Bells", axis: "bells", say: "{k}, with {numbers} numbers to choose. BIC {bic}. In the most frequent species of their bell: {major} penguins out of 342. Less than 90% sure: {unsure}.", one: "1 bell", many: "{k} bells" },
  },
  mount(root, context) {
    const { store, t } = context, height = () => Math.max(170, Math.min(340, Math.floor((context.room() - 290) / (isWide() ? 1 : 2))));
    const field = createField(context, { x: [-2.4, 2.4], y: [-2.4, 3], height, paint(plot) {
      const { groups, hills } = LOOK[store.get().k - 1];
      drawGroups(plot, SCALED, groups, 6);
      for (const hill of hills) drawHill(plot, hill);
    } });
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const curve = createPlot(canvas, { x: { min: 0.7, max: 6.3, step: 1, label: t("axis") }, y: { min: 1600, max: 1800, step: 50, label: "BIC" }, height, padding: { left: 48 }, paint(plot) {
      plot.axes();
      const points = LOOK.map(({ bic }, i) => ({ x: i + 1, y: bic }));
      plot.line(points);
      plot.points(points);
      plot.highlight(points[store.get().k - 1]);
    } }, context);
    const slider = createSlider(context, "k", { label: t("slider"), min: 1, max: 6 });
    root.append(beside("drawings", field.canvas, canvas), slider.element);
    return () => {
      slider.update();
      field.plot.redraw();
      curve.redraw();
    };
  },
  say({ store, t, number }) {
    const { k } = store.get(), { bic, major, unsure } = LOOK[k - 1];
    return t("say", { k: k === 1 ? t("one") : t("many", { k }), numbers: numbersOf(k), bic: number(bic, 1), major, unsure });
  },
  goals: { lowest: ({ k }) => k === LOWEST },
});
