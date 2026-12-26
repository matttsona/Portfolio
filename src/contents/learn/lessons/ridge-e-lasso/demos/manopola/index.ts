// The nine columns of the first demo, with a brake on the squares of the weights: the curve gives up the accidents, then everything.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { judge, learn, SOFT, TEN_DAYS } from "../../samples";
import { amount, createDays, dayWords, drawing, inside, tall } from "../../view";
import { createPlot } from "@/scripts/learn/kit/plot";

const FITS = SOFT.map((strength) => learn(TEN_DAYS.seen, "squares", strength));
const errors = FITS.map((fit) => ({ seen: judge(fit, TEN_DAYS.seen), rest: judge(fit, TEN_DAYS.rest) }));
const MOST = 12;

export default defineDemo({
  initial: { notch: 0 },
  text: {
    it: { ...dayWords.it, brake: "Freno", error: "errore, migliaia di bici", seen: "visti", rest: "nuovi", say: "Freno {strength}. Errore sui giorni visti: {seen}. Sui nuovi: {rest}. Peso più grande, senza segno: {weight}." },
    en: { ...dayWords.en, brake: "Brake", error: "error, thousands of bikes", seen: "seen", rest: "new", say: "Brake {strength}. Error on the days seen: {seen}. On the new ones: {rest}. Largest weight, sign aside: {weight}." },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const days = createDays(context, { labels: { degrees: t("degrees"), bikes: t("bikes") }, height: () => tall(context, 340, 170, 280), curves: () => [{ fit: FITS[0], quiet: true }, { fit: FITS[store.get().notch] }] });
    const canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: 0, max: SOFT.length - 1, step: 0 }, y: { min: 0, max: MOST, step: 4, label: t("error") }, padding: { top: 24, right: 12, bottom: 22, left: 30 }, height: () => (innerWidth < 768 ? 112 : 128),
      paint(plot) {
        const { notch } = store.get(), line = (what: "seen" | "rest") => errors.map((error, x) => ({ x, y: error[what] }));
        plot.axes();
        plot.line([{ x: notch, y: 0 }, { x: notch, y: MOST }], { thin: true });
        plot.line(line("seen"), { dashed: true });
        for (const piece of inside(line("rest"), 0, MOST)) plot.line(piece);
        plot.points([{ x: notch, y: errors[notch].seen }], { shape: "ring", size: 9 });
        if (errors[notch].rest <= MOST) plot.points([{ x: notch, y: errors[notch].rest }], { size: 10 });
        plot.text(t("seen"), { x: 6, y: errors[6].seen }, { dy: 16 });
        plot.text(t("rest"), { x: 6, y: errors[6].rest }, { dy: -9 });
        for (const x of [0, 4, 8, 11, 14]) plot.text(number(SOFT[x], 3), { x, y: 0 }, { dy: 16, align: x === 14 ? "right" : "center" });
      },
    }, context);
    const slider = createSlider(context, "notch", { label: t("brake"), min: 0, max: SOFT.length - 1, show: (notch) => number(SOFT[notch], 3) });
    root.append(days.canvas, slider.element, canvas);
    return () => {
      slider.update();
      days.plot.redraw();
      plot.redraw();
    };
  },
  say({ store, t, number, locale }) {
    const { notch } = store.get(), { seen, rest } = errors[notch];
    return t("say", { strength: number(SOFT[notch], 3), seen: amount(seen, locale), rest: amount(rest, locale), weight: amount(Math.max(...FITS[notch].w.map(Math.abs)), locale) });
  },
  goals: { low: ({ notch }) => errors[notch].rest < 4.5 },
});
