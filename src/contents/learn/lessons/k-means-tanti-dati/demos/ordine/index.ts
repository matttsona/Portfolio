// The same deliveries, mixed or written quarter by quarter: who reads a handful at a time runs after the last ones read.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { inOrder, rowsOf } from "../../scenes";
import { big, box, createMap, on, tall } from "../../view";

const SHOWN = 1500;

export default defineDemo({
  initial: { order: "file", who: "e" },
  text: {
    it: {
      order: "Nel file", file: "In ordine", mixed: "Mescolate", who: "Metodo", e: "E-means", batch: "Mini-batch",
      start: "La partenza: venti depositi a caso. Totale {total}.", say: "Lette {read} consegne; i punti grossi sono le ultime. Totale {total}.",
    },
    en: {
      order: "In the file", file: "In order", mixed: "Mixed", who: "Method", e: "E-means", batch: "Mini-batch",
      start: "The start: twenty depots at random. Total {total}.", say: "{read} deliveries read; the big dots are the last ones. Total {total}.",
    },
  },
  steps: { run: ({ order, who }) => inOrder(order, who), interval: 700 },
  mount(root, context) {
    const { stepper, store, t } = context;
    const { canvas, plot } = createMap(context, {
      low: -1, high: 11, height: () => tall(context, 320, 190, 400),
      paint(plot) {
        const { centres, handful } = stepper.current, points = rowsOf(store.get().order), apart = Math.floor(points.length / SHOWN);
        plot.points(points.filter((_, i) => i % apart === 0).map(on), { size: 1.5, packed: true, quiet: true });
        plot.points(handful.map((i) => on(points[i])), { size: 4, packed: true });
        plot.points(centres.map(on), { shape: "frame", size: 15 });
      },
    });
    const order = createChoice(context, "order", { label: t("order"), options: (["file", "mixed"] as const).map((value) => ({ value, text: t(value) })) });
    const who = createChoice(context, "who", { label: t("who"), options: (["e", "batch"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(canvas, box("knobs", order.element, who.element));
    return () => {
      order.update();
      who.update();
      plot.redraw();
    };
  },
  say: ({ stepper, t, locale }) => t(stepper.index ? "say" : "start", { read: big(stepper.current.read, locale), total: big(stepper.current.total, locale) }),
});
