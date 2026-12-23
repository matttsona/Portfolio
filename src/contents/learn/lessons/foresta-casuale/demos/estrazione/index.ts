// Twelve draws with replacement among the twelve passengers: who comes out twice, and who never does.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { twelve } from "@/scripts/learn/kit/trees/tree";
import { draw, generator } from "../../model";
import { createKey, element, mark, personText, words } from "../../view";

const N = twelve.length;

export default defineDemo({
  initial: { tree: 1 },
  text: {
    it: {
      ...words.it, slider: "Albero numero", never: "mai", list: "{who}, {what}",
      start: "Dodici persone, dodici sorteggi. Dopo ogni sorteggio la persona torna fra le altre.",
      first: "Sorteggio {i}: esce il numero {k}. Prima volta.", again: "Sorteggio {i}: esce di nuovo il numero {k}. Volte finora: {times}.",
      end: "{last} Finito: le persone diverse sono {different}, quelle mai uscite {out}.",
    },
    en: {
      ...words.en, slider: "Tree number", never: "never", list: "{who}, {what}",
      start: "Twelve people, twelve draws. After each draw the person goes back among the others.",
      first: "Draw {i}: number {k} comes out. First time.", again: "Draw {i}: number {k} comes out again. Times so far: {times}.",
      end: "{last} Finished: {different} different people, and {out} who never came out.",
    },
  },
  steps: {
    *run({ tree }) {
      const drawn = draw(N, generator(1000 + tree));
      for (let i = 0; i <= N; i++) yield { drawn: drawn.slice(0, i) };
    },
    interval: 1100,
  },
  mount(root, context) {
    const { stepper, t } = context, roll = element("div", "roll"), slots = element("div", "slots");
    for (const el of [roll, slots]) el.setAttribute("aria-hidden", "true");
    const slider = createSlider(context, "tree", { label: t("slider"), min: 1, max: 100 });
    slider.element.classList.add("inline");
    root.append(createKey(context), roll, slots, slider.element);
    return () => {
      const { drawn } = stepper.current, over = drawn.length === N;
      roll.replaceChildren(...twelve.map((person, i) => {
        const times = drawn.filter((place) => place === i).length;
        const el = element("div", "", element("span", "", String(i + 1)), mark(person.y), element("span", "", t("list", { who: t(person.x[0] ? "aWoman" : "aMan"), what: personText(context, person) })), element("span", "times", ...(times ? Array.from({ length: times }, () => element("i")) : [over ? t("never") : ""])));
        el.toggleAttribute("data-out", over && !times);
        el.toggleAttribute("data-now", drawn.at(-1) === i);
        return el;
      }));
      slots.replaceChildren(...Array.from({ length: N }, (_, i) => {
        const el = element("span", "", i < drawn.length ? String(drawn[i] + 1) : "");
        el.toggleAttribute("data-now", i === drawn.length - 1);
        return el;
      }));
      slider.update();
    };
  },
  say({ stepper, t }) {
    const { drawn } = stepper.current, i = drawn.length;
    if (!i) return t("start");
    const k = drawn[i - 1], times = drawn.filter((place) => place === k).length;
    const last = t(times === 1 ? "first" : "again", { i, k: k + 1, times }), different = new Set(drawn).size;
    return i < N ? last : t("end", { last, different, out: N - different });
  },
});
