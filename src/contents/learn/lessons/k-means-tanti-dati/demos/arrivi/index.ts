// By hand: a delivery arrives, and the reader says how much of the way the depot goes.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { depotAfter, meanOf, movedBy, ROAD } from "../../scenes";
import { box, createCanvas } from "../../view";

const SHARES = ["1", "2", "3", "4", "5"], isThere = (seen: number, share: string) => Math.abs(movedBy(seen, Number(share)) - depotAfter(seen)) < 1e-9;

export default defineDemo({
  initial: { seen: 2, share: "1" },
  text: {
    it: {
      seen: "Consegna", share: "Strada", km: "km", new: "nuova", before: "prima", now: "dopo",
      say: "Consegna {seen}, al km {at}. Il deposito era al km {before} e va al km {now}. La media delle prime {seen} è {mean}: {end}.", there: "ci sei", no: "non ci sei",
    },
    en: {
      seen: "Delivery", share: "Way", km: "km", new: "new", before: "before", now: "after",
      say: "Delivery {seen}, at km {at}. The depot was at km {before} and goes to km {now}. The mean of the first {seen} is {mean}: {end}.", there: "you are there", no: "not there",
    },
  },
  mount(root, context) {
    const { store, t } = context, canvas = createCanvas();
    const plot = createPlot(canvas, {
      x: { min: 0, max: 10, step: 1, label: t("km") }, y: { min: 0, max: 1, step: 0 }, padding: { left: 14, right: 14, top: 8, bottom: 40 }, height: () => 170,
      paint(plot) {
        const { seen, share } = store.get(), before = depotAfter(seen - 1), now = movedBy(seen, Number(share));
        plot.axes();
        plot.points(ROAD.slice(0, seen - 1).map((x) => ({ x, y: 0.14 })), { size: 9 });
        plot.points([{ x: ROAD[seen - 1], y: 0.14 }], { shape: "ring", size: 13 });
        plot.text(t("new"), { x: ROAD[seen - 1], y: 0.14 }, { dy: -13 });
        plot.line([{ x: before, y: 0.62 }, { x: ROAD[seen - 1], y: 0.62 }], { dashed: true, thin: true });
        plot.line([{ x: before, y: 0.62 }, { x: now, y: 0.62 }]);
        plot.points([{ x: before, y: 0.62 }], { shape: "frame", size: 13 });
        plot.points([{ x: now, y: 0.62 }], { shape: "square", size: 15 });
        plot.text(t("before"), { x: before, y: 0.62 }, { dy: 24 });
        plot.text(t("now"), { x: now, y: 0.62 }, { dy: -14 });
      },
    }, context);
    const seen = createSlider(context, "seen", { label: t("seen"), min: 2, max: ROAD.length });
    const share = createChoice(context, "share", { label: t("share"), options: SHARES.map((value) => ({ value, text: value === "1" ? "1" : `1/${value}` })) });
    root.append(canvas, box("knobs", seen.element, share.element));
    return () => {
      seen.update();
      share.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const { seen, share } = store.get();
    return t("say", { seen, at: ROAD[seen - 1], before: depotAfter(seen - 1), now: movedBy(seen, Number(share)), mean: meanOf(ROAD.slice(0, seen)), end: t(isThere(seen, share) ? "there" : "no") });
  },
  goals: { fourth: ({ seen, share }) => seen === 4 && isThere(seen, share) },
});
