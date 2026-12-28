// A circle of a thousand points as t-SNE and UMAP lay it down, started from the PCA or at random. The maps were made
// beforehand (counts-mappe.py): on a phone they would take too long.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { ringMap, ringAgreement } from "../../ring";
import { chartOf, pointsOf, tall } from "../../view";

const STARTS = ["pca", "1", "2", "3"] as const;

export default defineDemo({
  initial: { method: "tsne" as string, start: "1" as string },
  text: {
    it: { method: "Metodo", start: "Partenza", tsne: "t-SNE", umap: "UMAP", pca: "PCA", "1": "caso 1", "2": "caso 2", "3": "caso 3", say: "{method}, partenza {start}: accordo fra le distanze {agreement}.", from: "dalla PCA", at: "a caso n. {n}" },
    en: { method: "Method", start: "Start", tsne: "t-SNE", umap: "UMAP", pca: "PCA", "1": "random 1", "2": "random 2", "3": "random 3", say: "{method}, {start}: agreement between the distances {agreement}.", from: "started from the PCA", at: "random start no. {n}" },
  },
  mount(root, context) {
    const { store, t } = context, at = () => pointsOf(ringMap(store.get().method, store.get().start));
    const chart = chartOf(context, {
      height: () => tall(context, 260, 220, 380), points: at,
      paint({ plot }) {
        const all = at();
        plot.line([...all, all[0]], { thin: true });
        plot.points(all.filter((_, i) => i >= all.length / 2), { shape: "ring", size: 6, packed: true });
        plot.points(all.filter((_, i) => i < all.length / 2), { size: 6, packed: true });
      },
    });
    const choices = [
      createChoice(context, "method", { label: t("method"), options: (["tsne", "umap"] as const).map((value) => ({ value, text: t(value) })) }),
      createChoice(context, "start", { label: t("start"), options: STARTS.map((value) => ({ value, text: t(value) })) }),
    ];
    root.append(chart.canvas, ...choices.map(({ element }) => element));
    return () => {
      choices.forEach(({ update }) => update());
      chart.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { method, start } = store.get();
    return t("say", { method: t(method as "tsne"), start: start === "pca" ? t("from") : t("at", { n: start }), agreement: number(ringAgreement(method, start), 2) });
  },
  goals: { round: ({ method, start }) => ringAgreement(method, start) > 0.95 },
});
