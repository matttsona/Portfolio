// The four outcomes, a person at a time: each goes from the strip to its cell.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { outcomes, sort, x, y } from "../../model";
import { createChip, createKey, createMatrix, createStrip, dragThreshold, FEW, words } from "../../view";

const LIMITS: [number, number] = [20, 80];

export default defineDemo({
  initial: { t: 40 },
  text: {
    it: {
      ...words.it, slider: "Soglia t", say: "{x} ≥ {t}? {answer} La persona è un {who}: {verdict}", saysYes: "Sì: il modello dice positivo.", saysNo: "No: il modello dice negativo.",
      sayTp: "ha ragione. Vero positivo, trovato.", sayTn: "ha ragione. Vero negativo, escluso.", sayFp: "ha torto. Falso positivo, un falso allarme.", sayFn: "ha torto. Falso negativo, sfuggito.",
    },
    en: {
      ...words.en, slider: "Threshold t", say: "{x} ≥ {t}? {answer} The person is a {who}: {verdict}", saysYes: "Yes: the model says positive.", saysNo: "No: the model says negative.",
      sayTp: "it is right. True positive, found.", sayTn: "it is right. True negative, cleared.", sayFp: "it is wrong. False positive, a false alarm.", sayFn: "it is wrong. False negative, missed.",
    },
  },
  steps: { run: ({ t }) => sort(x, y, t), interval: 1800 },
  mount(root, context) {
    const { store, stepper } = context;
    const strip = createStrip(context, {
      axis: FEW, people: () => ({ x, y }), threshold: () => store.get().t, size: [10, 13],
      waiting: (i) => i > stepper.current.i, ring: () => stepper.current.i,
    });
    const slider = createSlider(context, "t", { label: context.t("slider"), min: LIMITS[0], max: LIMITS[1] });
    const matrix = createMatrix(context, { chips: true }), chips = x.map((value, i) => createChip(context, value, y[i]));
    root.append(strip.canvas, matrix.element, slider.element);
    context.more.append(createKey(context, { side: true }));
    dragThreshold(strip, () => store.get().t, (t) => store.set({ t }), LIMITS);
    let before = stepper.index;
    return () => {
      const { index } = stepper, came = index === before + 1;
      before = index;
      slider.update();
      strip.plot.redraw();
      matrix.update(stepper.current.cells);
      chips.forEach((chip, i) => {
        chip.style.transform = "";
        const cell = i <= index ? stepper.at(i)?.cell : undefined;
        if (!cell) chip.remove();
        else if (chip.parentElement !== matrix.chips(cell)) matrix.chips(cell).append(chip);
      });
      if (!came) return;
      // From the mark to its place in the table.
      const chip = chips[index], to = chip.getBoundingClientRect(), box = strip.canvas.getBoundingClientRect(), from = strip.place(index);
      const dx = box.left + from.x - to.left - 5, dy = box.top + from.y - to.top - to.height / 2;
      context.glide((progress) => (chip.style.transform = progress === 1 ? "" : `translate(${dx * (1 - progress)}px, ${dy * (1 - progress)}px)`));
    };
  },
  say({ store, stepper, t: text }) {
    const { t } = store.get(), { i, cell } = stepper.current;
    const verdict = text(({ tp: "sayTp", tn: "sayTn", fp: "sayFp", fn: "sayFn" } as const)[cell]);
    return text("say", { x: x[i], t, answer: text(x[i] >= t ? "saysYes" : "saysNo"), who: text(y[i] ? "patient" : "donor"), verdict });
  },
  goals: { noneMissed: ({ t }) => outcomes(x, y, t).fn === 0 },
});
