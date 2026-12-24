// The trail changes the height, the height changes the temperature: two rates, and their product.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { LONG, PER_METRE, temperature, warming } from "../../ground";
import { altitude, slopeAt } from "../../model";
import { createTrace, createTrail, tall, words } from "../../view";

export default defineDemo({
  initial: { x: 1 },
  text: {
    it: { ...words.it, warm: "temperatura, °C", perKm: "Per ogni km", perMetre: "Per ogni metro in su", metres: "{n} m", degrees: "{n} °C", say: "Km {x}: {y} m, {degrees} °C. Andando avanti {how}.", colder: "fa più freddo", warmer: "fa più caldo", same: "la temperatura non cambia" },
    en: { ...words.en, warm: "temperature, °C", perKm: "For every km", perMetre: "For every metre up", metres: "{n} m", degrees: "{n} °C", say: "Km {x}: {y} m, {degrees} °C. Going on, {how}.", colder: "it gets colder", warmer: "it gets warmer", same: "the temperature does not change" },
  },
  mount(root, context) {
    const { store, t, number } = context, at = () => store.get().x;
    const trail = createTrail(context, { at, slope: () => slopeAt(at()), height: () => tall(context, 470, 170, 240) });
    const warm = createTrace(context, { at, value: temperature, label: t("warm"), min: 12, max: 15.5, step: 1, height: () => 150 });
    const slider = createSlider(context, "x", { label: t("walk"), min: 0, max: LONG, step: 0.1, show: (x) => `${number(x, 1)} km` });
    const chain = document.createElement("dl");
    chain.className = "chain";
    const [climb, perMetre, both] = ["perKm", "perMetre", "perKm"].map((name) => {
      const box = document.createElement("div"), title = document.createElement("dt"), value = document.createElement("dd");
      title.textContent = t(name as "perKm");
      box.append(title, value);
      chain.append(box);
      return value;
    });
    perMetre.textContent = `× (${number(PER_METRE, 4)}) °C`;
    root.append(slider.element, trail.canvas, chain, warm.canvas);
    return () => {
      const { x } = store.get();
      slider.update();
      climb.textContent = t("metres", { n: number(slopeAt(x) + 0, 1) });
      both.textContent = `= ${t("degrees", { n: number(warming(x) + 0, 3) })}`;
      trail.plot.redraw();
      warm.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { x } = store.get(), rate = warming(x);
    return t("say", { x: number(x, 1), y: number(altitude(x), 0), degrees: number(temperature(x), 1), how: t(Math.abs(rate) < 1e-3 ? "same" : rate < 0 ? "colder" : "warmer") });
  },
  goals: { warmest: ({ x }) => Math.abs(x - 3) < 0.01 },
});
