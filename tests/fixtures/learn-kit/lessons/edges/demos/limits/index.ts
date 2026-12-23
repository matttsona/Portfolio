// A window that cannot be wider than its data, and a value the algorithm fails on.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { gain, sums, values, width } from "./algorithm";

export default defineDemo({
  initial: { values, width, gain },
  accepts: ({ values, width }) => width <= values.length,
  text: { it: { width: "Larghezza", say: "Somma {sum}" }, en: { width: "Width", say: "Sum {sum}" } },
  steps: { run: ({ values, width, gain }) => sums(values, width, gain) },
  mount(root, context) {
    const slider = createSlider(context, "width", { label: context.t("width"), min: 1, max: 9 });
    root.append(slider.element);
    return slider.update;
  },
  say: ({ stepper, t }) => t("say", stepper.current),
  goals: { two: ({ width }) => width === 2 },
});
