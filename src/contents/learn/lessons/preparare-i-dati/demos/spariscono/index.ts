// The 1046 known ages, some of which are made to disappear in three different ways: where the mean of those left goes,
// and whether the classes can bring it back.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { AGES, bins, facts, vanish, type Why, WHYS } from "../../samples";
import { createHistogram, tall } from "../../view";

const EVERYBODY = bins(AGES, 4, 84), TRUE = facts(AGES).mean;
/** (The same way and share are asked for by the drawing, the sentence and the goals.) */
const found = new Map<string, ReturnType<typeof vanish>>();
function after(why: string, share: number) {
  const key = `${why} ${share}`, now = found.get(key) ?? vanish(why as Why, share / 100);
  found.set(key, now);
  return now;
}

export default defineDemo({
  initial: { why: "chance", share: 30 },
  text: {
    it: { why: "Chi non ha l’età", chance: "A caso", class: "Di più in 3ª", age: "Di più dai 40", share: "Quante ne spariscono", x: "età, anni", y: "passeggeri", true: "vera", left: "rimaste", say: "Restano {left} età, con media {mean}. Quella vera è {true}. Corretta con le classi: {corrected}." },
    en: { why: "Who has no age", chance: "At random", class: "More in 3rd", age: "More from 40", share: "How many disappear", x: "age, years", y: "passengers", true: "true", left: "left", say: "{left} ages are left, with a mean of {mean}. The true one is {true}. Corrected with the classes: {corrected}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createHistogram(context, {
      now: () => ({ all: EVERYBODY, bins: bins(after(store.get().why, store.get().share).left, 4, 84), most: 200, label: t("x"), count: t("y") }),
      height: () => tall(context, 330),
      over(plot, top) {
        const { why, share } = store.get(), { mean } = after(why, share), right = mean > TRUE;
        plot.line([{ x: TRUE, y: 0 }, { x: TRUE, y: top }], { dashed: true });
        plot.line([{ x: mean, y: 0 }, { x: mean, y: top }]);
        plot.text(right ? `${t("true")}\u00a0` : `\u00a0${t("true")}`, { x: TRUE, y: top }, { align: right ? "right" : "left", dy: -6 });
        plot.text(right ? `\u00a0${t("left")}` : `${t("left")}\u00a0`, { x: mean, y: top }, { align: right ? "left" : "right", dy: -6 });
      },
    });
    const why = createChoice(context, "why", { label: t("why"), options: WHYS.map((value) => ({ value, text: t(value) })) });
    const share = createSlider(context, "share", { label: t("share"), min: 0, max: 60, step: 5, show: (n) => `${n}%` });
    root.append(why.element, share.element, canvas);
    return () => {
      why.update();
      share.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { why, share } = store.get(), { left, mean, corrected } = after(why, share);
    return t("say", { left: left.length, mean: number(mean, 1), true: number(TRUE, 1), corrected: number(corrected, 1) });
  },
  goals: {
    /** The mean of those left is off by more than two years, and the classes do not bring it back. */
    lost: ({ why, share }) => {
      const { mean, corrected } = after(why, share);
      return Math.abs(mean - TRUE) > 2 && Math.abs(corrected - TRUE) > 2;
    },
  },
});
