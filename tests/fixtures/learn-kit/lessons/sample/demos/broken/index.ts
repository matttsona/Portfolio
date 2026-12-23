// Goes wrong at its third step: the rest of the page must not.
import { defineDemo } from "@/scripts/learn/kit/demo";

export default defineDemo({
  initial: { n: 0 },
  text: { it: { say: "Passo {n}" }, en: { say: "Step {n}" } },
  steps: { *run() { for (let n = 1; n < 9; n++) yield { n }; } },
  mount: (root, { stepper }) => () => {
    if (stepper.index === 2) throw new Error("sample failure");
    root.textContent = String(stepper.current.n);
  },
  say: ({ stepper, t }) => t("say", { n: stepper.current.n }),
});
