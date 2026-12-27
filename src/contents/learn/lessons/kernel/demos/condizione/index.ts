// Three points, three ways of saying how alike two of them are, and a mixture of the three: its length up there, squared,
// can never be below zero. With one of the three ways it can, so that way is no dot product anywhere.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { lengthSquared, LIKENESS, THREE } from "../../samples";
import { element } from "../../view";

const NAMES = ["A", "B", "C"], KEYS = ["a", "b", "c"] as const;
type State = { way: string; a: number; b: number; c: number };
const partsOf = ({ a, b, c }: Readonly<State>) => [a, b, c], wayOf = ({ way }: Readonly<State>) => LIKENESS[way as keyof typeof LIKENESS];

export default defineDemo({
  initial: { way: "near", a: 1, b: 1, c: 1 } as State,
  text: {
    it: { way: "Somiglianza", near: "vicini", bell: "campana", square: "(x · z + 1)²", part: "Parte di {name}", say: "Lunghezza al quadrato: {sum}. {verdict}", fine: "Può esistere.", never: "Sotto zero: non può esistere." },
    en: { way: "Likeness", near: "near", bell: "bell", square: "(x · z + 1)²", part: "Part of {name}", say: "Length squared: {sum}. {verdict}", fine: "It can exist.", never: "Below zero: it cannot exist." },
  },
  mount(root, context) {
    const { store, t, number } = context, table = element("table", "alike"), names = element("tr"), head = element("thead"), body = element("tbody");
    const heading = (text: string, scope: string) => {
      const cell = element("th", "", text);
      cell.scope = scope;
      return cell;
    };
    names.append(element("td"), ...NAMES.map((name) => heading(name, "col")));
    head.append(names);
    const cells = NAMES.map((name) => {
      const line = element("tr"), own = NAMES.map(() => ({ likeness: element("span"), share: element("strong") }));
      line.append(heading(name, "row"), ...own.map(({ likeness, share }) => {
        const cell = element("td");
        cell.append(likeness, share);
        return cell;
      }));
      body.append(line);
      return own;
    });
    table.append(head, body);
    const parts = [
      createChoice(context, "way", { label: t("way"), options: (["near", "bell", "square"] as const).map((value) => ({ value, text: t(value) })) }),
      ...KEYS.map((key, i) => createSlider(context, key, { label: t("part", { name: NAMES[i] }), min: -2, max: 2, step: 0.5, show: (value) => number(value, 1) })),
    ];
    root.append(table, ...parts.map((part) => part.element));
    return () => {
      const state = store.get(), mix = partsOf(state), alike = wayOf(state);
      parts.forEach((part) => part.update());
      cells.forEach((own, i) => own.forEach(({ likeness, share }, j) => {
        const value = alike(THREE[i], THREE[j]);
        likeness.textContent = number(value, 2);
        share.textContent = number(mix[i] * mix[j] * value, 2);
      }));
    };
  },
  say({ store, t, number }) {
    const state = store.get(), sum = lengthSquared(wayOf(state), partsOf(state));
    return t("say", { sum: number(sum, 2), verdict: t(sum < -1e-9 ? "never" : "fine") });
  },
  goals: { below: (state) => lengthSquared(wayOf(state), partsOf(state)) < -1e-9 },
});
