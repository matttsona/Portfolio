// The threshold goes up a unit at a time, on the people to learn from: what one kind of error gains, the other loses.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { precision, recall, sweep } from "../../model";
import { learning } from "../../people";
import { ALL, createCurve, createKey, createStrip, element, percent, share, words } from "../../view";

const { x, y } = learning;

export default defineDemo({
  initial: { show: "measures" },
  text: {
    it: {
      ...words.it, which: "Che cosa mostra la curva", measures: "Precisione e richiamo", errors: "I due errori", share: "%", count: "persone",
      precision: "precisione", recall: "richiamo", say: "Soglia {t}: falsi allarmi {fp}, sfuggiti {fn}, errori in tutto {errors}. Precisione {p}, richiamo {r}.",
    },
    en: {
      ...words.en, which: "What the curve shows", measures: "Precision and recall", errors: "The two errors", share: "%", count: "people",
      precision: "precision", recall: "recall", say: "Threshold {t}: false alarms {fp}, missed {fn}, errors in all {errors}. Precision {p}, recall {r}.",
    },
  },
  steps: { run: () => sweep(x, y), inputs: [], interval: 220 },
  mount(root, context) {
    const { store, stepper, t: text } = context, isErrors = () => store.get().show === "errors";
    const strip = createStrip(context, { axis: ALL, people: () => learning, threshold: () => stepper.current.t, size: [2.5, 5], budget: () => share(context, 210, 0.56, 150, 320) });
    const key = element("p", "demo-key people-key"), names = [element("span"), element("span")];
    const items = names.map((name, i) => {
      const item = element("span");
      item.append(element("i", i ? "dashed" : "solid"), name);
      return item;
    });
    key.append(...items);
    const curve = createCurve(context, {
      axis: ALL, threshold: () => stepper.current.t, height: () => share(context, 210, 0.44, 120, 210),
      // (From 214 false alarms, off the drawing, down: the other line is to be seen as well.)
      most: () => 100, label: () => text(isErrors() ? "count" : "share"),
      lines: () => {
        const seen = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!);
        const line = (of: (step: (typeof seen)[number]) => number) => seen.map((step) => ({ x: step.t, y: of(step) })).filter(({ y }) => y <= 100);
        return isErrors() ? [line(({ cells }) => cells.fp), line(({ cells }) => cells.fn)] : [line(({ cells }) => 100 * precision(cells)), line(({ cells }) => 100 * recall(cells))];
      },
    });
    const choice = createChoice(context, "show", { label: text("which"), options: [{ value: "measures", text: text("measures") }, { value: "errors", text: text("errors") }] });
    root.append(strip.canvas, key, curve.canvas, choice.element);
    context.more.append(createKey(context));
    return () => {
      names[0].textContent = text(isErrors() ? "fp" : "precision");
      names[1].textContent = text(isErrors() ? "fn" : "recall");
      strip.plot.redraw();
      curve.plot.redraw();
      choice.update();
    };
  },
  say(context) {
    const { t, cells } = context.stepper.current;
    return context.t("say", { t, fp: cells.fp, fn: cells.fn, errors: cells.fp + cells.fn, p: percent(context, precision(cells)), r: percent(context, recall(cells)) });
  },
});
