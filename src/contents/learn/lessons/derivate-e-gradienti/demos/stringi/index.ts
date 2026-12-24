// The slope measured over shorter and shorter stretches: the drawing comes nearer each time, and the curve straightens.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { percent } from "../../ground";
import { altitude, measure, slopeAt, start } from "../../model";
import { newCanvas, sample, tall } from "../../view";

export default defineDemo({
  initial: { start },
  text: {
    it: { say: "Avanti di {h}: {how} di {climb} m. Pendenza misurata: {slope} metri ogni km, cioè il {percent}%.", up: "si sale", down: "si scende", end: "Il conto esatto dà {exact}.", km: "{n} km", m: "{n} m" },
    en: { say: "{h} further on: you {how} {climb} m. Measured slope: {slope} metres every km, that is {percent}%.", up: "climb", down: "go down", end: "The exact calculation gives {exact}.", km: "{n} km", m: "{n} m" },
  },
  steps: { run: ({ start }) => measure(start), interval: 1600 },
  mount(root, context) {
    const { store, stepper, t, number, glide } = context, canvas = newCanvas();
    let h = stepper.current.h, last = stepper.index;
    const span = () => {
      const { start } = store.get(), from = start - 0.3 * h, to = start + 1.4 * h;
      const heights = sample(altitude, from, to, 40).map(({ y }) => y), low = Math.min(...heights), high = Math.max(...heights), air = 0.25 * (high - low);
      return { from, to, low: low - air, high: high + air };
    };
    const plot = createPlot(canvas, {
      x: () => ({ min: span().from, max: span().to, step: 0 }), y: () => ({ min: span().low, max: span().high, step: 0 }),
      padding: { top: 12, right: 12, bottom: 12, left: 12 }, height: () => tall(context, 230, 190, 320),
      paint(plot) {
        const { start } = store.get(), { from, to, low } = span(), a = { x: start, y: altitude(start) }, b = { x: start + h, y: altitude(start + h) };
        const line = sample(altitude, from, to, 100);
        line.slice(1).forEach((point, i) => plot.region({ x0: line[i].x, x1: point.x, y0: low, y1: (line[i].y + point.y) / 2 }, { level: 0.0625 }));
        plot.line([a, { x: b.x, y: a.y }], { thin: true });
        plot.line([{ x: b.x, y: a.y }, b], { thin: true });
        plot.line(line);
        plot.line([a, b], { dashed: true });
        plot.points([a, b], { shape: "square", size: 9 });
        const { h: long, climb } = stepper.current, down = climb < 0;
        plot.text(long < 0.1 ? t("m", { n: number(1000 * long, 0) }) : t("km", { n: long }), { x: (a.x + b.x) / 2, y: a.y }, { dy: down ? -8 : 16 });
        plot.text(` ${t("m", { n: number(climb, Math.abs(climb) < 1 ? 3 : 2) })}`, { x: b.x, y: (a.y + b.y) / 2 }, { align: "left", dy: 4 });
      },
    }, context);
    root.append(canvas);
    return () => {
      const to = stepper.current.h, from = h, next = stepper.index === last + 1;
      last = stepper.index;
      const draw = (progress: number) => {
        h = from * (to / from) ** progress;
        plot.redraw();
      };
      if (next) glide(draw);
      else draw(1);
    };
  },
  say({ store, stepper, t, number }) {
    const { h, climb, slope } = stepper.current, digits = Math.abs(climb) < 1 ? 3 : 2;
    const said = t("say", { h: h < 0.1 ? t("m", { n: number(1000 * h, 0) }) : t("km", { n: h }), how: t(climb < 0 ? "down" : "up"), climb: number(Math.abs(climb), digits), slope: number(slope, 2), percent: number(percent(slope), 2) });
    return stepper.done ? `${said} ${t("end", { exact: number(slopeAt(store.get().start), 2) })}` : said;
  },
});
