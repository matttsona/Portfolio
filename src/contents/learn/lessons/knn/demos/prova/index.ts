// The two distances on the messages, for each k: errors in cross-validation.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import file from "../../data/prova.json";
import { figures, share } from "../../view";

const both = (rows: number[][]) => rows.map(([fp, fn]) => ({ fp, fn, all: fp + fn }));
export const COUNT = both(file.count.validation), SHARE = both(file.share.validation), least = Math.min(...SHARE.map(({ all }) => all));

export default defineDemo({
  initial: { notch: 1 },
  text: {
    it: { slider: "Quanti vicini, da 1 a 51", y: "errori su 4070", count: "parole diverse", share: "quota non in comune", say: "k = {k}. Contando le parole diverse: {a} errori, di cui {afn} spam sfuggiti. Con la quota non in comune: {b}, di cui {bfn} spam sfuggiti." },
    en: { slider: "How many neighbours, 1 to 51", y: "errors out of 4070", count: "different words", share: "share not in common", say: "k = {k}. Counting the different words: {a} errors, {afn} of them spam let through. With the share not in common: {b}, {bfn} of them spam let through." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 1, max: 51, step: 10, label: "k" }, y: { min: 0, max: 500, step: 100, label: t("y") }, height: () => share(context, 290, 190, 320),
      paint(plot) {
        const at = store.get().notch - 1, points = (rows: { all: number }[]) => rows.map(({ all }, i) => ({ x: file.k[i], y: all }));
        plot.axes();
        plot.line(points(COUNT), { dashed: true });
        plot.line(points(SHARE));
        plot.points([points(COUNT)[at]], { shape: "ring", size: 10 });
        plot.points([points(SHARE)[at]], { shape: "square", size: 10 });
      },
    }, context);
    const slider = createSlider(context, "notch", { label: t("slider"), min: 1, max: file.k.length, show: (notch) => String(file.k[notch - 1]) });
    root.append(canvas, figures([`--- ${t("count")}`, `— ${t("share")}`]), slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const at = store.get().notch - 1, a = COUNT[at], b = SHARE[at];
    return t("say", { k: file.k[at], a: a.all, afn: a.fn, b: b.all, bfn: b.fn });
  },
  goals: { best: ({ notch }) => SHARE[notch - 1].all === least },
});
