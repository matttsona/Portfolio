// The filter on the 1017 messages set aside: with the words that are there only, or with the absent ones too.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { aside, judge } from "../../messages";
import { element } from "../../view";

const KEYS = ["tn", "fp", "fn", "tp"] as const;

export default defineDemo({
  initial: { counts: "present", extra: 1 },
  text: {
    it: {
      which: "Che cosa conta", present: "solo le parole presenti", all: "anche quelle assenti", slider: "Messaggi inventati per parte",
      tn: "buoni lasciati passare", fp: "buoni bloccati per errore", fn: "spam sfuggiti", tp: "spam bloccati",
      say: "{wrong} errori su {all}: {fp} messaggi buoni bloccati e {fn} spam sfuggiti.",
    },
    en: {
      which: "What counts", present: "only the words there", all: "the absent ones too", slider: "Made-up messages on each side",
      tn: "good ones let through", fp: "good ones blocked by mistake", fn: "spam that got through", tp: "spam blocked",
      say: "{wrong} errors out of {all}: {fp} good messages blocked and {fn} spam ones let through.",
    },
  },
  mount(root, context) {
    const { store, t } = context, box = element("div", "cells");
    const cells = KEYS.map((key) => {
      const cell = element("p", key === "fp" || key === "fn" ? "wrong" : ""), value = element("b");
      cell.append(value, t(key));
      box.append(cell);
      return { key, value };
    });
    const choice = createChoice(context, "counts", { label: t("which"), options: [{ value: "present", text: t("present") }, { value: "all", text: t("all") }] });
    const slider = createSlider(context, "extra", { label: t("slider"), min: 1, max: 50 });
    root.append(box, choice.element, slider.element);
    return () => {
      const { counts, extra } = store.get(), now = judge(extra, counts === "all");
      for (const { key, value } of cells) value.textContent = String(now[key]);
      choice.update();
      slider.update();
    };
  },
  say({ store, t }) {
    const { counts, extra } = store.get(), { fp, fn } = judge(extra, counts === "all");
    return t("say", { wrong: fp + fn, all: aside.length, fp, fn });
  },
  goals: {
    fewer: ({ counts, extra }) => {
      const { fp, fn } = judge(extra, counts === "all");
      return fp + fn < 20;
    },
  },
});
