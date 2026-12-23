// An algorithm that never ends: the cap does.
import { defineDemo } from "@/scripts/learn/kit/demo";

export default defineDemo({
  initial: {},
  text: { it: { say: "{n}" }, en: { say: "{n}" } },
  steps: {
    *run() {
      for (let n = 1; ; n++) yield { n };
    },
  },
  mount: () => () => {},
  say: ({ stepper, t }) => t("say", stepper.current),
});
