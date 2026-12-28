// A depot too many here, one too few there: which one to take, and where to put it.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { formatNumber } from "@/scripts/learn/kit/format";
import { costOf, FEW, groupsOf, moved, STUCK } from "../../scenes";
import { box, createMap, on, tall } from "../../view";

const COSTS = STUCK.map((_, g) => costOf(g)), BEFORE = moved(-1, -1).total;
const nowOf = ({ from, to }: { from: string; to: string }) => moved(Number(from) - 1, Number(to) - 1);

export default defineDemo({
  initial: { from: "0", to: "0" },
  text: {
    it: {
      from: "Prendi", to: "Accanto a", none: "–", start: "Totale {before}. K-means è fermo qui.",
      cost: "Senza il deposito {from} il totale salirebbe di {cost}. Scegli dove metterlo.", place: "Hai scelto dove: accanto al {to}. Ora scegli quale prendere.", same: "È lo stesso deposito: non si muove niente.",
      say: "Il deposito {from} va accanto al {to}, poi un giro di k-means. Totale: da {before} a {total}.",
    },
    en: {
      from: "Take", to: "Beside", none: "–", start: "Total {before}. K-means has stopped here.",
      cost: "Without depot {from} the total would go up by {cost}. Choose where to put it.", place: "You have chosen where: beside {to}. Now choose which one to take.", same: "It is the same depot: nothing moves.",
      say: "Depot {from} goes beside {to}, then one round of k-means. Total: from {before} to {total}.",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createMap(context, {
      low: -0.2, high: 9.6, height: () => tall(context, 270, 190, 340),
      paint(plot) {
        const { centres } = nowOf(store.get()), groups = groupsOf(FEW, centres);
        FEW.forEach((p, i) => plot.line([on(p), on(centres[groups[i]])], { thin: true }));
        plot.points(FEW.map(on), { size: 8 });
        plot.points(centres.map(on), { shape: "frame", size: 17 });
        centres.forEach((c, g) => plot.text(String(g + 1), on(c), { dy: -13 }));
      },
    });
    const options = ["0", "1", "2", "3", "4"].map((value) => ({ value, text: value === "0" ? t("none") : value }));
    const from = createChoice(context, "from", { label: t("from"), options }), to = createChoice(context, "to", { label: t("to"), options });
    root.append(canvas, box("knobs", from.element, to.element));
    return () => {
      from.update();
      to.update();
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const { from, to } = store.get(), one = (value: number) => formatNumber(value, locale, 1), before = one(BEFORE);
    if (from === "0") return to === "0" ? t("start", { before }) : t("place", { to });
    if (to === "0") return t("cost", { from, cost: one(COSTS[Number(from) - 1]) });
    return from === to ? t("same") : t("say", { from, to, before, total: one(nowOf({ from, to }).total) });
  },
  goals: { low: (state) => nowOf(state).total < 12 },
});
