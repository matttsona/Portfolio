// The code's own demo: the frequency of a word, as counted and with the made-up messages.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { extra, frequency, having, messages } from "../../model";
import { createRows, percent } from "../../view";

export default defineDemo({
  initial: { having, messages, extra },
  accepts: ({ having, messages }) => having <= messages,
  text: {
    it: { counted: "contata", corrected: "corretta", say: "({having} + {extra}) / ({messages} + 2 × {extra}) = {share}. Contata era {before}." },
    en: { counted: "as counted", corrected: "corrected", say: "({having} + {extra}) / ({messages} + 2 × {extra}) = {share}. As counted it was {before}." },
  },
  mount(root, context) {
    const { store, t } = context, rows = createRows(2);
    root.append(rows.element);
    return () => {
      const { having, messages, extra } = store.get();
      rows.update([[t("counted"), percent(context, having / messages)], [t("corrected"), percent(context, frequency(having, messages, extra))]]);
    };
  },
  say(context) {
    const { having, messages, extra } = context.store.get();
    return context.t("say", { having, messages, extra, share: percent(context, frequency(having, messages, extra)), before: percent(context, having / messages) });
  },
});
