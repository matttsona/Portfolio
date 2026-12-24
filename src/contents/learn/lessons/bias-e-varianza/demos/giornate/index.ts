// The same model on one day of measures or on another: with few intervals it always says the same wrong thing, with
// many it says something else each time.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { DAYS, HOURS, KNOB, measure, TRUTH } from "../../days";
import { learn, mean } from "../../model";
import { createDay, tall, words } from "../../view";

const days = Array.from({ length: DAYS }, (_, i) => measure(i + 1));
const off = (answers: number[]) => mean(TRUTH.map((t, i) => Math.abs(answers[Math.floor((i * answers.length) / HOURS.length)] - t)));

export default defineDemo({
  initial: { notch: 3, day: 1, show: "one" },
  text: {
    it: { ...words.it, day: "Giornata", show: "Risposte sul disegno", one: "Di questa giornata", all: "Di tutte e 20", say: "{m}, giornata {day}. In media le risposte sono lontane {off} gradi dalla temperatura vera.", single: "1 intervallo", many: "{n} intervalli" },
    en: { ...words.en, day: "Day", show: "Answers in the drawing", one: "Of this day", all: "Of all 20", say: "{m}, day {day}. On average the answers are {off} degrees from the true temperature.", single: "1 interval", many: "{n} intervals" },
  },
  mount(root, context) {
    const { store, t, number } = context, now = () => store.get(), m = () => KNOB[now().notch];
    const day = createDay(context, {
      measures: () => days[now().day - 1], answers: () => learn(days[now().day - 1], m()),
      others: () => (now().show === "all" ? days.map((d) => learn(d, m())) : []), height: () => tall(context, 290),
    });
    const knob = createSlider(context, "notch", { label: t("knob"), min: 0, max: KNOB.length - 1, show: (i) => number(KNOB[i]) });
    const which = createSlider(context, "day", { label: t("day"), min: 1, max: DAYS });
    const show = createChoice(context, "show", { label: t("show"), options: (["one", "all"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(day.canvas, knob.element, which.element, show.element);
    return () => {
      for (const part of [knob, which, show]) part.update();
      day.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { notch, day } = store.get(), m = KNOB[notch];
    return t("say", { m: m === 1 ? t("single") : t("many", { n: m }), day, off: number(off(learn(days[day - 1], m)), 1) });
  },
});
