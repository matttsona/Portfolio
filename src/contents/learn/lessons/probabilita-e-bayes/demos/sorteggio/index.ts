// Messages drawn at random: the share of spam jumps about, then settles near that of all of them.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { draw, shareOf } from "../../model";
import { ALL, GOOD, SPAM } from "../../messages";
import { element, percent } from "../../view";

const TEN = 10, MOST = 1000;

export default defineDemo({
  initial: { seed: 1 },
  text: {
    it: { slider: "Sorteggio numero", x: "messaggi estratti", y: "spam, %", all: "tutti: {share}", say: "{n} messaggi estratti, {spam} spam: {spam} / {n} = {share}.", after: "Dopo {n}: {share}" },
    en: { slider: "Draw number", x: "messages drawn", y: "spam, %", all: "all: {share}", say: "{n} messages drawn, {spam} spam: {spam} / {n} = {share}.", after: "After {n}: {share}" },
  },
  steps: {
    *run({ seed }) {
      const drawn = draw(SPAM, GOOD, seed);
      for (let n = TEN; n <= MOST; n += TEN) yield { n, share: shareOf(drawn, n) };
    },
    interval: 110,
  },
  mount(root, context) {
    const { stepper, t } = context, canvas = document.createElement("canvas"), figures = element("p", "figures");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: MOST, label: t("x") }, y: { min: 0, max: 40, label: t("y") },
      height: () => Math.max(190, Math.min(300, context.room() - 240)),
      paint(plot) {
        const points = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!).map(({ n, share }) => ({ x: n, y: 100 * share })), all = (100 * SPAM) / ALL;
        plot.axes();
        plot.line([{ x: 0, y: all }, { x: MOST, y: all }], { dashed: true, thin: true });
        plot.text(t("all", { share: percent(context, SPAM / ALL) }), { x: MOST, y: all }, { align: "right", dy: -22 });
        plot.line(points);
        plot.points([points.at(-1)!], { shape: "square", size: 8 });
      },
    }, context);
    const slider = createSlider(context, "seed", { label: t("slider"), min: 1, max: 14 });
    root.append(canvas, figures, slider.element);
    return () => {
      plot.redraw();
      slider.update();
      figures.replaceChildren(...[TEN, 100, MOST].filter((n) => n <= stepper.current.n).map((n) => element("span", "", t("after", { n, share: percent(context, stepper.at(n / TEN - 1)!.share) }))));
    };
  },
  say(context) {
    const { n, share } = context.stepper.current;
    return context.t("say", { n, spam: Math.round(n * share), share: percent(context, share) });
  },
  goals: { third: ({ seed }) => shareOf(draw(SPAM, GOOD, seed), TEN) >= 0.3 },
});
