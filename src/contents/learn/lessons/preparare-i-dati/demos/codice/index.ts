// The numbers of a column learnt and used, a step at a time: six passengers to learn from, two new ones. The reader
// says whether the new ones may take part in the learning.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { ages, apply, type Column, learn, median, newAge } from "../../model";
import { type Cell, createTable } from "../../view";

interface State {
  ages: number[];
  newAge: number;
  from: string;
}
/** The learning rows (the last has no age), then the two new ones (the last has no age). */
const columnOf = ({ ages, newAge }: Pick<State, "ages" | "newAge">): { training: Column; fresh: Column } => ({ training: [...ages, null], fresh: [newAge, null] });
const learntBy = (state: State) => {
  const { training, fresh } = columnOf(state);
  return learn(state.from === "training" ? training : [...training, ...fresh]);
};
/** What a step has reached: how many of the numbers are learnt, how many rows are on the new scale. */
interface Step {
  learnt: 0 | 1 | 2 | 3;
  ready: number;
}

export default defineDemo({
  initial: { ages, newAge, from: "training" } as State,
  text: {
    it: {
      from: "I numeri si imparano", training: "Sull’addestramento", all: "Su tutte le righe", caption: "Una colonna di età, riempita e poi portata sulla nuova scala", who: "riga", age: "età", filled: "riempita", scaled: "nuova scala", fresh: "nuovo {i}",
      middle: "mediana {n}", center: "media {n}", spread: "deviazione {n}",
      start: "Una colonna con dei buchi: {training} righe per imparare e 2 nuove, che arrivano dopo.", first: "Le età note in fila: {row}. Quella di mezzo è {middle}, e riempie i buchi.", second: "La media della colonna riempita è {center}.", third: "La sua deviazione standard è {spread}. Ora i tre numeri sono fermi.", put: "({value} − {center}) / {spread} = {result}", new: "Riga nuova, stessi tre numeri: {put}", leak: "Riga nuova. I tre numeri li ha cambiati anche lei: {put}",
    },
    en: {
      from: "The numbers are learnt", training: "On the training rows", all: "On all the rows", caption: "A column of ages, filled in and then put on the new scale", who: "row", age: "age", filled: "filled in", scaled: "new scale", fresh: "new {i}",
      middle: "median {n}", center: "mean {n}", spread: "deviation {n}",
      start: "A column with gaps: {training} rows to learn from, and 2 new ones that come later.", first: "The known ages in order: {row}. The one in the middle is {middle}, and it fills the gaps.", second: "The mean of the filled column is {center}.", third: "Its standard deviation is {spread}. The three numbers are now fixed.", put: "({value} − {center}) / {spread} = {result}", new: "A new row, the same three numbers: {put}", leak: "A new row. It had a hand in the three numbers itself: {put}",
    },
  },
  steps: {
    *run(state): Generator<Step> {
      const { training, fresh } = columnOf(state);
      for (const learnt of [0, 1, 2, 3] as const) yield { learnt, ready: 0 };
      for (let ready = 1; ready <= training.length + fresh.length; ready++) yield { learnt: 3, ready };
    },
    inputs: ["ages", "newAge", "from"],
    interval: 1300,
  },
  mount(root, context) {
    const { store, stepper, t, number } = context;
    const from = createChoice(context, "from", { label: t("from"), options: (["training", "all"] as const).map((value) => ({ value, text: t(value) })) });
    const table = createTable([t("who"), t("age"), t("filled"), t("scaled")], t("caption"));
    const line = document.createElement("p");
    line.className = "learnt";
    root.append(from.element, table.element, line);
    return () => {
      from.update();
      const state = store.get(), { learnt, ready } = stepper.current as Step, { training, fresh } = columnOf(state), numbers = learntBy(state);
      const column = [...training, ...fresh], put = apply(column, numbers), gap: Cell = { text: "", look: "gap" };
      table.set(column.map((value, i) => [
        { text: i < training.length ? String(i + 1) : t("fresh", { i: i - training.length + 1 }) },
        value === null ? gap : { text: number(value) },
        learnt ? { text: number(value ?? numbers.middle, 2), ...(learnt === 1 && value === null && { look: "new" as const }) } : { text: "" },
        i < ready ? { text: number(put[i], 2), ...(i === ready - 1 && { look: "new" as const }) } : { text: "" },
      ]), (i) => i === ready - 1);
      line.replaceChildren(...(["middle", "center", "spread"] as const).map((name, i) => Object.assign(document.createElement("span"), { textContent: t(name, { n: i < learnt ? number(numbers[name], 2) : "…" }) })));
    };
  },
  say({ store, stepper, t, number }) {
    const state = store.get(), { learnt, ready } = stepper.current as Step, { training, fresh } = columnOf(state), numbers = learntBy(state);
    const [middle, center, spread] = [numbers.middle, numbers.center, numbers.spread].map((value) => number(value, 2));
    if (!learnt) return t("start", { training: training.length });
    const seen = [...training, ...(state.from === "training" ? [] : fresh)].filter((value) => value !== null).sort((a, b) => a - b);
    if (learnt === 1) return t("first", { row: seen.map((value) => number(value)).join("; "), middle });
    if (learnt === 2) return t("second", { center });
    if (!ready) return t("third", { spread });
    const column = [...training, ...fresh], value = column[ready - 1] ?? numbers.middle;
    const put = t("put", { value: number(value, 2), center, spread, result: number(apply(column, numbers)[ready - 1], 2) });
    return ready <= training.length ? put : t(state.from === "training" ? "new" : "leak", { put });
  },
  goals: {
    /** The ages to learn from are the ones of the start, and yet the median is another: only a new row can have moved it. */
    moved: (state) => state.ages.join() === ages.join() && learntBy(state).middle !== median(ages),
  },
});
