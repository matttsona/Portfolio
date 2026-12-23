// The code's own demo: the reader's twelve numbers, in the panel or here in the drawing, and what is learned from them.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { learned, x, y } from "../../model";
import { createSearch, saySearch, search, searchWords } from "../../search";
import { FEW, speciesName } from "../../view";

const LIMITS = { min: 182, max: 225 };
const first = learned(x, y).t;
/** Opened on the result; the reader can go back to the first step. Once for each visit, not at a change of language. */
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { x, y },
  accepts: ({ x, y }) => x.length === y.length && new Set(x).size > 1,
  text: {
    it: { ...searchWords.it, which: "Pinguino da spostare", measure: "Lunghezza della pinna, mm", one12: "{n}. {name}, {x} mm" },
    en: { ...searchWords.en, which: "Penguin to move", measure: "Flipper length, mm", one12: "{n}. {name}, {x} mm" },
  },
  steps: { run: search, interval: 900 },
  mount(root, context) {
    const { store, stepper, signal } = context;
    if (!opened.has(stepper)) {
      opened.add(stepper);
      stepper.seek(Infinity);
    }
    const view = createSearch(context, { axis: FEW, penguins: () => store.get(), size: [10, 13], rows: 4 });
    const move = (i: number, to: number) => {
      const length = Math.max(LIMITS.min, Math.min(LIMITS.max, Math.round(to)));
      if (length !== store.get().x[i]) store.set({ x: store.get().x.map((value, k) => (k === i ? length : value)) });
    };

    // For the keyboard, and for a thumb that cannot aim: choose a penguin, then its length.
    const pick = document.createElement("div"), chosen = document.createElement("label"), select = document.createElement("select");
    pick.className = "penguin-pick";
    chosen.append(context.t("which"), " ", select);
    const measure = document.createElement("label"), name = document.createElement("span"), range = document.createElement("input"), value = document.createElement("output");
    measure.className = "demo-slider";
    name.textContent = context.t("measure");
    Object.assign(range, { type: "range", min: String(LIMITS.min), max: String(LIMITS.max), step: "1" });
    measure.append(name, range, value);
    pick.append(chosen);
    select.append(...x.map((_, i) => Object.assign(document.createElement("option"), { value: String(i) })));
    select.value = "5";
    const showPick = () => {
      const { x, y } = store.get(), i = Number(select.value);
      [...select.options].forEach((option, k) => (option.textContent = context.t("one12", { n: k + 1, name: speciesName(context, y[k]), x: x[k] })));
      range.value = String(x[i]);
      value.textContent = context.number(x[i]);
    };
    select.addEventListener("change", showPick, { signal });
    range.addEventListener("input", () => move(Number(select.value), range.valueAsNumber), { signal });

    root.append(...view.elements, pick, measure);
    view.strip.plot.dragX({
      grab(at, touch) {
        const i = view.strip.under(at, touch);
        return i === null ? null : { i, x: store.get().x[i] };
      },
      move({ i }, to) {
        select.value = String(i);
        move(i, to);
      },
    });
    return () => {
      view.update();
      showPick();
    };
  },
  say: (context) => saySearch(context, context.store.get()),
  goals: { moved: ({ x, y }) => learned(x, y).t !== first },
});
