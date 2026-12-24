// What the mistakes cost, when a good message blocked is worse than spam let through: with the threshold that suits
// the price, and with the usual 50%.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createKey } from "@/scripts/learn/kit/strip";
import { threshold } from "../../model";
import { COSTS, METHODS, NEVER, PRICES } from "../../results";
import { createRows, share, words } from "../../view";

type Kind = "fit" | "half";
const cheapest = (notch: number, kind: Kind) => METHODS.map((method, m) => ({ method, cost: COSTS[m][notch - 1][kind] })).sort((a, b) => a.cost - b.cost)[0];

export default defineDemo({
  initial: { notch: 1 },
  text: {
    it: { ...words.it, slider: "Un buono bloccato vale quanti spam sfuggiti", x: "costo medio", fit: "soglia adatta", half: "soglia 50%", say: "Prezzo {price}: si blocca da {t}% in su. Costa meno {a}, {ca}. Con la soglia al 50% costerebbe meno {b}, {cb}. Non bloccare mai niente costa {never}." },
    en: { ...words.en, slider: "One good message blocked is worth how many spam let through", x: "mean cost", fit: "threshold that suits", half: "threshold 50%", say: "Price {price}: block from {t}% up. {a} costs least, {ca}. With the threshold at 50% {b} would cost least, {cb}. Never blocking anything costs {never}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const top = () => Math.ceil(Math.max(NEVER, ...COSTS.flatMap((row) => Object.values(row[store.get().notch - 1]))) / 50) * 50;
    const { canvas, plot } = createRows(context, {
      axis: () => ({ min: 0, max: top(), step: top() > 150 ? 50 : 25, label: t("x") }), height: () => share(context, 320, 230),
      paint(plot, rowOf) {
        const { notch } = store.get();
        plot.line([{ x: NEVER, y: 0.55 }, { x: NEVER, y: 4.75 }], { dashed: true });
        METHODS.forEach((_, m) => {
          const { fit, half } = COSTS[m][notch - 1];
          plot.line([{ x: fit, y: rowOf(m) }, { x: half, y: rowOf(m) }]);
          plot.points([{ x: half, y: rowOf(m) }], { shape: "ring", size: 11 });
          plot.points([{ x: fit, y: rowOf(m) }], { shape: "square", size: 10 });
        });
      },
    });
    const slider = createSlider(context, "notch", { label: t("slider"), min: 1, max: PRICES.length, show: (notch) => String(PRICES[notch - 1]) });
    root.append(canvas, createKey([{ mark: "square", text: t("fit"), strong: true }, { mark: "ring", text: t("half") }]), slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number, locale }) {
    const { notch } = store.get(), price = PRICES[notch - 1], a = cheapest(notch, "fit"), b = cheapest(notch, "half");
    return t("say", { price, t: number(100 * threshold(price), 0), a: words[locale][a.method], ca: number(a.cost), b: words[locale][b.method], cb: number(b.cost), never: number(NEVER) });
  },
  goals: { knn: ({ notch }) => cheapest(notch, "fit").method === "knn" },
});
