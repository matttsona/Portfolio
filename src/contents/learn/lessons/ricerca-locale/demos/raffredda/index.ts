// The trip while it cools: the map, the length after so many tries, and the numbers of the code's panel.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { cool, type Cooling, FRAMES, type MapName, MAPS } from "../../samples";
import { createFigure, createMap, element, isWide, row } from "../../view";

const ends = new Map<string, number>();
/** The shortest trip met in the whole cooling. */
function endOf(state: Readonly<Cooling>): number {
  const key = [state.map, state.hot, state.cold, state.tries, state.seed].join();
  if (!ends.has(key)) {
    let best = Infinity;
    for (const frame of cool(state)) best = frame.best;
    ends.set(key, best);
  }
  return ends.get(key)!;
}

export default defineDemo({
  initial: { map: "few", hot: 500, cold: 5, tries: 2000, seed: 1 } as Cooling,
  accepts: ({ hot, cold }) => hot >= cold,
  text: {
    it: {
      picture: "L’Italia con il giro di adesso", map: "Città", few: "20", many: "110", seed: "Sorteggio", tried: "Prove", temperature: "Temperatura T", length: "Giro di adesso, km", least: "Il più corto, km", temperatureShort: "T", lengthShort: "Adesso, km", across: "prove", down: "km",
      start: "Si parte da un giro tirato a sorte, di {length} km. Il più corto possibile è di {best} km.", say: "Dopo {k} prove la temperatura è {T} e il giro è di {length} km.", end: "Fine, dopo {k} prove: il più corto incontrato è di {least} km.", best: "È il più corto che esista.", over: "Il più corto che esista ne misura {best}.",
    },
    en: {
      picture: "Italy with the present trip", map: "Cities", few: "20", many: "110", seed: "Draw", tried: "Tries", temperature: "Temperature T", length: "Present trip, km", least: "Shortest met, km", temperatureShort: "T", lengthShort: "Now, km", across: "tries", down: "km",
      start: "The start is a trip drawn at random, {length} km long. The shortest possible is {best} km.", say: "After {k} tries the temperature is {T} and the trip is {length} km.", end: "The end, after {k} tries: the shortest trip met is {least} km.", best: "It is the shortest there is.", over: "The shortest there is measures {best}.",
    },
  },
  steps: { run: cool, interval: 260 },
  mount(root, context) {
    const { store, stepper, t, number } = context, map = createMap(context, t("picture"), isWide() ? 300 : innerWidth < 360 ? 150 : 166), canvas = element("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const frames = () => Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!);
    const plot = createPlot(canvas, {
      x: () => ({ min: 0, max: store.get().tries, label: isWide() ? t("across") : undefined }), y: () => ({ min: 0, max: store.get().map === "few" ? 10000 : 60000, step: store.get().map === "few" ? 5000 : 30000, label: t("down") }),
      height: () => (isWide() ? 180 : 92), padding: { left: 46, top: 24, bottom: isWide() ? 46 : 22 },
      paint(plot) {
        const { best } = MAPS[store.get().map as MapName], seen = frames().map(({ k, length }) => ({ x: k, y: length }));
        plot.axes();
        plot.line([{ x: 0, y: best }, { x: store.get().tries, y: best }], { dashed: true, thin: true });
        plot.line(seen, { symbol: "change" });
        plot.points([seen.at(-1)!], { size: 9 });
      },
    }, context);
    const figures = isWide() ? (["tried", "temperature", "length", "least"] as const).map((name) => createFigure(t(name))) : (["tried", "temperatureShort", "lengthShort"] as const).map((name) => createFigure(t(name)));
    figures[1].element.dataset.symbol = "T";
    const choice = createChoice(context, "map", { label: t("map"), options: [{ value: "few", text: t("few") }, { value: "many", text: t("many") }] }), seed = createSlider(context, "seed", { label: t("seed"), min: 1, max: 20 });
    root.append(row("local-cooling", map.element as unknown as HTMLElement, row("local-figures", ...figures.map(({ element }) => element)), canvas), row("local-knobs", choice.element, seed.element));
    return () => {
      const { k, temperature, trip, length, best } = stepper.current;
      choice.update();
      seed.update();
      map.update(store.get().map as MapName, { trip });
      // (On a phone the last figure has no room: the sentence says it at the end.)
      figures.forEach(({ write }, i) => write(number([k, temperature, length, best][i], i === 1 ? 1 : 0)));
      plot.redraw();
    };
  },
  say({ store, stepper, t, number }) {
    const { k, temperature, length, best: least } = stepper.current, { best } = MAPS[store.get().map as MapName];
    if (!k) return t("start", { length, best });
    if (stepper.index < FRAMES) return t("say", { k, T: number(temperature, 1), length });
    return `${t("end", { k, least })} ${least === best ? t("best") : t("over", { best })}`;
  },
  goals: { slow: (state) => state.map === "many" && endOf(state) < 6100 },
});
