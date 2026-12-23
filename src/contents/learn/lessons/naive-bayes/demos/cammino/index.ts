// The whole algorithm on one message: the 300 words one after the other, each with its push, there or not.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { probability, score, startOf } from "../../model";
import { MESSAGES, table } from "../../messages";
import { percent, signed } from "../../view";

const LAST = table.words.length;

export default defineDemo({
  initial: { message: MESSAGES[3] as string },
  text: {
    it: {
      which: "Messaggio", x: "parole del vocabolario", y: "raddoppi", spam: "spam", good: "buono",
      sayStart: "Partenza: log₂(476 / 3594) = {total}.", there: "c’è", absent: "non c’è",
      say: "Parola {i} di 300, «{word}»: {is}. Spinta {push}, totale {total}.",
      end: "Dopo 300 parole il totale è {total}: probabilità di spam {share}. Le parole presenti hanno spinto {on}, quelle assenti {off}.",
    },
    en: {
      which: "Message", x: "words of the vocabulary", y: "doublings", spam: "spam", good: "good",
      sayStart: "Start: log₂(476 / 3594) = {total}.", there: "there", absent: "not there",
      say: "Word {i} of 300, “{word}”: {is}. Push {push}, total {total}.",
      end: "After 300 words the total is {total}: probability of spam {share}. The words there pushed {on}, the absent ones {off}.",
    },
  },
  steps: {
    *run({ message }) {
      const total = startOf(table);
      yield { i: 0, word: "", there: false, push: 0, total, on: 0, off: 0 };
      let i = 0, on = 0, off = 0;
      for (const step of score(new Set(message.split(" ")), table, 1)) {
        if (step.there) on += step.push;
        else off += step.push;
        yield { i: ++i, ...step, on, off };
      }
    },
    interval: 45,
  },
  mount(root, context) {
    const { stepper, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: LAST, label: t("x") }, y: { min: -20, max: 10, label: t("y") },
      height: () => Math.max(190, Math.min(320, context.room() - 250)),
      paint(plot) {
        const walk = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!), points = walk.map(({ i, total }) => ({ x: i, y: total }));
        plot.axes();
        plot.line([{ x: 0, y: 0 }, { x: LAST, y: 0 }], { dashed: true, thin: true });
        plot.text(t("spam"), { x: LAST, y: 0 }, { align: "right", dy: -20 });
        plot.text(t("good"), { x: LAST, y: 0 }, { align: "right", dy: 14 });
        plot.line(points);
        plot.points(walk.filter(({ there }) => there).map(({ i, total }) => ({ x: i, y: total })), { shape: "square", size: 7 });
        plot.points([points.at(-1)!], { shape: "ring", size: 10 });
      },
    }, context);
    const choice = createChoice(context, "message", { label: t("which"), options: [MESSAGES[3], MESSAGES[0], MESSAGES[2]].map((value) => ({ value, text: value })) });
    root.append(canvas, choice.element);
    return () => {
      plot.redraw();
      choice.update();
    };
  },
  say(context) {
    const { i, word, there, push, total, on, off } = context.stepper.current, { t } = context;
    if (!i) return t("sayStart", { total: signed(context, total) });
    if (i === LAST) return t("end", { total: signed(context, total), share: percent(context, probability(total)), on: signed(context, on), off: signed(context, off) });
    return t("say", { i, word, is: t(there ? "there" : "absent"), push: signed(context, push), total: signed(context, total) });
  },
});
