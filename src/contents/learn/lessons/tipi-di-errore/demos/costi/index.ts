// The threshold that costs least, with the costs set by the reader: chosen on one half of the people, tried on the other.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { chosen, outcomes } from "../../model";
import { aside, learning } from "../../people";
import { createSearch, saySearch, search, searchWords } from "../../search";
import { ALL, createKey, element } from "../../view";

export default defineDemo({
  initial: { missed: 10, alarm: 1 },
  text: {
    it: { ...searchWords.it, fresh: "Con la soglia {t}, sui 304 tenuti da parte: sfuggiti {fn} × {missed} + falsi allarmi {fp} × {alarm} = {cost}." },
    en: { ...searchWords.en, fresh: "With threshold {t}, on the 304 kept aside: missed {fn} × {missed} + false alarms {fp} × {alarm} = {cost}." },
  },
  steps: { run: (costs) => search(learning, costs), interval: 220 },
  mount(root, context) {
    const { store, stepper } = context;
    const view = createSearch(context, { axis: ALL, people: () => learning, size: [2.5, 5], rest: 190 });
    const sliders = (["missed", "alarm"] as const).map((key) => createSlider(context, key, { label: context.t(key), min: 1, max: 20 }));
    const fresh = element("p", "figures");
    root.append(...view.elements, ...sliders.map(({ element }) => element));
    context.more.append(fresh, createKey(context));
    return () => {
      const { missed, alarm } = store.get(), { t } = stepper.current.best, { fn, fp } = outcomes(aside.x, aside.y, t);
      view.update();
      sliders.forEach(({ update }) => update());
      // (Those kept aside are not looked at before the choice is made.)
      fresh.textContent = stepper.current.end ? context.t("fresh", { t, fn, fp, missed, alarm, cost: fn * missed + fp * alarm }) : "";
    };
  },
  say: saySearch,
  goals: { high: ({ missed, alarm }) => chosen(learning.x, learning.y, missed, alarm).t > 53 },
});
