// The applications to Berkeley: for men and for women a column for each department, as wide as the share of them who applied
// there and as tall as the share admitted. The area is the rate of all together. The reader moves the women's applications.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { DEPARTMENTS, type Group, overall, rateOf, shares } from "../../samples";
import { createDrawing, createTable, percent, tall } from "../../view";

const men = overall("men");

export default defineDemo({
  initial: { moved: 0 },
  text: {
    it: {
      moved: "Domande delle donne spostate", men: "uomini ammessi, %", women: "donne ammesse, %", x: "domande, %", mean: "in tutto {mean}%", department: "Dipar\u00adtimento", menRate: "Uomini ammessi", womenRate: "Donne ammesse", place: "Domande delle donne",
      say: "In tutto è ammesso il {men}% degli uomini e il {women}% delle donne. {who}.", behind: "Le donne sembrano sfavorite", ahead: "Ora sono avanti le donne",
    },
    en: {
      moved: "Women’s applications moved", men: "men admitted, %", women: "women admitted, %", x: "applications, %", mean: "overall {mean}%", department: "Depart\u00adment", menRate: "Men admitted", womenRate: "Women admitted", place: "Women’s appli\u00adcations",
      say: "Overall, {men}% of the men and {women}% of the women are admitted. {who}.", behind: "Women look disadvantaged", ahead: "Now women are ahead",
    },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const drawings = (["men", "women"] as Group[]).map((group) => createDrawing(context, {
      x: { min: 0, max: 100, step: 0, label: group === "women" ? t("x") : undefined }, y: { min: 0, max: 100, step: 50, label: t(group) },
      padding: { top: 26, right: 14, bottom: group === "women" ? 38 : 22, left: 34 }, height: () => tall(context, 330, 340, 400) / 2,
      paint(plot) {
        const { moved } = store.get(), mean = percent(overall(group, moved));
        plot.axes();
        let from = 0;
        shares(group, moved).forEach((share, i) => {
          const to = from + percent(share), high = percent(rateOf(DEPARTMENTS[i], group));
          plot.region({ x0: from, x1: to, y0: 0, y1: high }, { level: 0.125, symbol: "r" });
          plot.line([{ x: from, y: 0 }, { x: from, y: high }, { x: to, y: high }, { x: to, y: 0 }], { symbol: "w" });
          // (A letter needs its room: the narrowest columns are read from the table.)
          if (plot.distanceX(from, to) > 9) plot.text(DEPARTMENTS[i].name, { x: (from + to) / 2, y: 0 }, { dy: 15 });
          from = to;
        });
        plot.line([{ x: 0, y: mean }, { x: 100, y: mean }], { dashed: true, symbol: "t" });
        plot.text(t("mean", { mean: number(mean, 1) }), { x: 100, y: mean }, { align: "right", dy: -6, symbol: "t" });
      },
    }));
    const slider = createSlider(context, "moved", { label: t("moved"), min: 0, max: 100, show: (n) => `${n}%` });
    const table = createTable([t("department"), t("menRate"), t("womenRate"), t("place")]);
    root.append(slider.element, ...drawings.map(({ canvas }) => canvas));
    context.more.append(table.element);
    return () => {
      slider.update();
      for (const { plot } of drawings) plot.redraw();
      const asked = shares("women", store.get().moved), write = (value: number) => `${number(percent(value), 0)}%`;
      table.fill(DEPARTMENTS.map((department, i) => [department.name, write(rateOf(department, "men")), write(rateOf(department, "women")), write(asked[i])]));
    };
  },
  say({ store, t, number }) {
    const women = overall("women", store.get().moved);
    return t("say", { men: number(percent(men), 1), women: number(percent(women), 1), who: t(women > men ? "ahead" : "behind") });
  },
  goals: { ahead: ({ moved }) => overall("women", moved) > men },
});
