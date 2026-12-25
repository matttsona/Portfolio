// Two round trips crossed in two ways: digit by digit, which repeats cities, and keeping the order of the second.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { orderCross } from "../../model";
import { PARENTS, plain } from "../../samples";
import { createLine } from "../../view";

const [FIRST, SECOND] = PARENTS.map((trip) => [...trip]);
const LETTERS = [...FIRST].sort();
const numbers = (trip: readonly string[]) => trip.map((city) => LETTERS.indexOf(city));

export default defineDemo({
  initial: { cut: 3 },
  text: {
    it: { a: "Primo genitore", b: "Secondo", plain: "Incrocio semplice", order: "Con l’ordine", cut: "Taglio dopo", twice: "Incrocio semplice: {twice} compare due volte, {missing} manca. Non è un giro.", many: "Incrocio semplice: {twice} compaiono due volte, {missing} mancano. Non è un giro.", fine: "Con questo taglio l’incrocio semplice dà un giro valido: le prime {n} città sono le stesse nei due genitori.", rest: "Con l’ordine: {head} dal primo, poi {tail} come vengono nel secondo.", and: "e" },
    en: { a: "First parent", b: "Second", plain: "Plain crossover", order: "Keeping order", cut: "Cut after", twice: "Plain crossover: {twice} appears twice, {missing} is missing. It is not a trip.", many: "Plain crossover: {twice} appear twice, {missing} are missing. It is not a trip.", fine: "With this cut plain crossover gives a valid trip: the first {n} cities are the same in the two parents.", rest: "Keeping order: {head} from the first, then {tail} as they come in the second.", and: "and" },
  },
  mount(root, context) {
    const { store, t } = context, lines = (["a", "b", "plain", "order"] as const).map((name) => createLine(t(name)));
    const slider = createSlider(context, "cut", { label: t("cut"), min: 1, max: 7 });
    for (const [i, { element }] of lines.entries()) {
      element.classList.add("letters");
      if (i > 1) element.classList.add("result");
      root.append(element);
    }
    root.append(slider.element);
    return () => {
      const { cut } = store.get(), { child, twice } = plain(cut), ordered = orderCross(numbers(FIRST), numbers(SECOND), cut).map((city) => LETTERS[city]);
      slider.update();
      const cells = (trip: readonly string[], from: "first" | "second" | "child") => trip.map((text, i) => ({ text, other: from === "second" || (from === "child" && i >= cut) }));
      lines[0].update(cells(FIRST, "first"));
      lines[1].update(cells(SECOND, "second"));
      lines[2].update(cells([...child], "child").map((cell) => ({ ...cell, twice: twice.includes(cell.text) })), twice.length ? "✗" : "✓");
      lines[3].update(cells(ordered, "child"), "✓");
    };
  },
  say({ store, t, locale }) {
    const { cut } = store.get(), { twice, missing } = plain(cut), list = (all: string[]) => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} ${locale === "it" && all.at(-1) === "E" ? "ed" : t("and")} ${all.at(-1)}`);
    const head = FIRST.slice(0, cut), tail = SECOND.filter((city) => !head.includes(city));
    const said = twice.length ? t(twice.length === 1 ? "twice" : "many", { twice: list(twice), missing: list(missing) }) : t("fine", { n: cut });
    return `${said} ${t("rest", { head: list(head), tail: list(tail) })}`;
  },
  goals: { valid: ({ cut }) => !plain(cut).twice.length },
});
