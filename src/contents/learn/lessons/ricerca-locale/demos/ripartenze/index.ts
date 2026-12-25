// Two hundred descents from trips drawn at random: how short each one ends.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { BEST, DESCENTS, descents } from "../../samples";
import { element, isWide } from "../../view";

const RANGE = { min: 3420, max: 4030 }, WIDE = 5;

export default defineDemo({
  initial: { n: 1 },
  text: {
    it: { slider: "Discese fatte", across: "lunghezza a cui si ferma, km", down: "discese", first: "La prima discesa si ferma a {last} km. Il giro più corto è di {best} km.", say: "La discesa numero {n} si ferma a {last} km. Finora la più corta è di {least} km, trovata {hits} su {n}.", once: "1 volta", times: "{k} volte" },
    en: { slider: "Descents made", across: "length where it stops, km", down: "descents", first: "The first descent stops at {last} km. The shortest trip is {best} km.", say: "Descent number {n} stops at {last} km. The shortest so far is {least} km, found {hits} out of {n}.", once: "once", times: "{k} times" },
  },
  mount(root, context) {
    const { store, t } = context, canvas = element("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { ...RANGE, step: isWide() ? 100 : 200, label: t("across") }, y: { min: 0, max: 62, step: 20, label: t("down") }, height: () => (isWide() ? 280 : 250),
      paint(plot) {
        const ends = descents().slice(0, store.get().n), last = ends.at(-1)!, piles = new Map<number, number>();
        for (const end of ends) piles.set(end, (piles.get(end) ?? 0) + 1);
        plot.axes();
        for (const [end, k] of piles) plot.region({ x0: end - WIDE, x1: end + WIDE, y0: 0, y1: k }, { level: end === last ? 1 : 0.5 });
        plot.points([{ x: last, y: piles.get(last)! + 3 }], { shape: "triangle", size: 8 });
        const least = Math.min(...ends);
        plot.text(`${least} km`, { x: least, y: Math.max(piles.get(least)! + 6, 10) }, { align: "left", dy: -4 });
      },
    }, context);
    const slider = createSlider(context, "n", { label: t("slider"), min: 1, max: DESCENTS });
    root.append(canvas, slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const { n } = store.get(), ends = descents().slice(0, n), last = ends.at(-1)!, least = Math.min(...ends), k = ends.filter((end) => end === least).length;
    return n === 1 ? t("first", { last, best: BEST }) : t("say", { n, last, least, hits: k === 1 ? t("once") : t("times", { k }) });
  },
});
