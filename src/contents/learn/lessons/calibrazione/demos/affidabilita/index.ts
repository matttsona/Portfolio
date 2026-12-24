// The filter's curve against what happens: messages with a similar total, together, and the share of them that is spam.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { groups, VERSIONS } from "../../filter";
import { createCurves, percent, tall } from "../../view";

export default defineDemo({
  initial: {},
  text: {
    it: { x: "totale del filtro", y: "spam, %", say: "Totale intorno a {total}: {spam} spam su {count}, cioè {share}. Il filtro dice {said}." },
    en: { x: "the filter’s total", y: "spam, %", say: "Total around {total}: {spam} spam out of {count}, that is {share}. The filter says {said}." },
  },
  steps: {
    *run() {
      for (const group of groups) yield group;
    },
    interval: 1500,
  },
  mount(root, context) {
    const { stepper, t } = context;
    const curves = createCurves(context, { labels: { x: t("x"), y: t("y") }, rules: () => [{ rule: VERSIONS.raw }], shown: () => stepper.index + 1, height: () => tall(context, 170) });
    root.append(curves.canvas);
    return curves.plot.redraw;
  },
  say(context) {
    const { stepper, t, number } = context, { total, spam, count, share } = stepper.current;
    // (Two decimals near the ends, or everything would be 0 or 100.)
    return t("say", { total: number(total, 1), spam, count, share: percent(context, share), said: percent(context, VERSIONS.raw(total), 2) });
  },
});
