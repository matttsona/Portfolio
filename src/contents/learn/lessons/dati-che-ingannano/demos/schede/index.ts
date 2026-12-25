// The ballots of 1936: who got one, and who sent it back. Two columns, as wide as a group is in the list and as tall as it
// answers: the shaded part is the ballots that came back. Different lists and answers end in the same result.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { ballots, DIGEST } from "../../samples";
import { createDrawing, percent, tall } from "../../view";

type State = { list: number; his: number; others: number };
const counted = ({ list, his, others }: Readonly<State>) => ballots(list / 100, his / 100, others / 100);
/** How far from the Digest's own result, in whole points: the worse of the two shares. */
function away(state: Readonly<State>): number {
  const { back, share } = counted(state), gap = (mine: number, its: number) => Math.abs(Math.round(percent(mine)) - Math.round(percent(its)));
  return Math.max(gap(share, DIGEST.roosevelt / DIGEST.back), gap(back, DIGEST.back / DIGEST.sent));
}

export default defineDemo({
  initial: { list: 61, his: 24, others: 24 } as State,
  text: {
    it: {
      list: "Elettori di Roosevelt nell’elenco", his: "Di loro, rispondono", others: "Degli altri, rispondono", x: "elenco, %", y: "rispondono, %", roosevelt: "Roosevelt", rest: "gli altri",
      say: "Torna il {back}% delle schede, e il {share}% è per Roosevelt.", digest: "È il risultato della rivista.", near: "È a un punto dal risultato della rivista.",
    },
    en: {
      list: "Roosevelt voters in the list", his: "Of them, answer", others: "Of the others, answer", x: "list, %", y: "answer, %", roosevelt: "Roosevelt", rest: "the others",
      say: "{back}% of the ballots come back, and {share}% are for Roosevelt.", digest: "This is the magazine’s result.", near: "This is one point away from the magazine’s result.",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createDrawing(context, {
      x: { min: 0, max: 100, step: 25, label: t("x") }, y: { min: 0, max: 60, step: 20, label: t("y") }, padding: { top: 26, right: 14, bottom: 38, left: 34 }, height: () => tall(context, 330, 200, 280),
      paint(plot) {
        const { list, his, others } = store.get();
        plot.axes();
        for (const [x0, x1, y1, level, name] of [[0, list, his, 0.5, t("roosevelt")], [list, 100, others, 0.125, t("rest")]] as const) {
          plot.region({ x0, x1, y0: 0, y1 }, { level });
          plot.line([{ x: x0, y: 0 }, { x: x0, y: y1 }, { x: x1, y: y1 }, { x: x1, y: 0 }]);
          plot.text(name, { x: (x0 + x1) / 2, y: y1 }, { dy: -7 });
        }
      },
    });
    const show = (n: number) => `${n}%`;
    const sliders = [
      createSlider(context, "list", { label: t("list"), min: 30, max: 70, show }),
      createSlider(context, "his", { label: t("his"), min: 5, max: 50, show }),
      createSlider(context, "others", { label: t("others"), min: 5, max: 50, show }),
    ];
    root.append(...sliders.map(({ element }) => element), canvas);
    return () => {
      for (const slider of sliders) slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const state = store.get(), { back, share } = counted(state), said = t("say", { back: number(percent(back), 0), share: number(percent(share), 0) });
    return away(state) > 1 ? said : `${said} ${t(away(state) ? "near" : "digest")}`;
  },
  goals: { answers: (state) => state.list === 61 && away(state) <= 1 },
});
