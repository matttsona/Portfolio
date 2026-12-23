// The place it glides to depends on the data, not on the step's number: like a learned threshold.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";

export default defineDemo({
  initial: { first: 2, last: 90 },
  text: { it: { first: "Primo", say: "Verso {to}" }, en: { first: "First", say: "To {to}" } },
  steps: {
    *run({ first, last }) {
      yield { to: first };
      yield { to: last };
    },
  },
  mount(root, context) {
    const { stepper } = context;
    const place = document.createElement("output");
    place.dataset.place = "";
    const slider = createSlider(context, "first", { label: context.t("first"), min: 0, max: 100 });
    root.append(place, slider.element);
    let shown = stepper.current.to, step = stepper.index;
    const put = (to: number) => (place.textContent = String((shown = to)));
    return () => {
      slider.update();
      const from = shown, { to } = stepper.current;
      if (step === stepper.index) return void put(to);
      step = stepper.index;
      context.glide((progress) => put(from + (to - from) * progress));
    };
  },
  say: ({ stepper, t }) => t("say", { to: stepper.current.to }),
});
