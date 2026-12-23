// A tenth of the training people away, ten times over: the answers that change, for a pruned tree and for a forest.
import { defineDemo } from "@/scripts/learn/kit/demo";
import file from "../../data/stabilita.json";
import { changes } from "../../forest";
import { element } from "../../view";

const NAMES = ["pruned", "forest"] as const, TENTHS = 10;
const count = (name: (typeof NAMES)[number], tenth: number) => changes(file[name][tenth], file[name][0]).filter(Boolean).length;

export default defineDemo({
  initial: {},
  text: {
    it: {
      pruned: "Albero potato", forest: "Foresta", changed: "{n} cambiate",
      start: "Ogni casella è una delle 262 persone del test. Queste sono le risposte di partenza: per ora non è cambiato niente.",
      say: "Fuori il gruppo {i} di 10. Risposte cambiate: {a} per l’albero potato, {b} per la foresta. In media, finora: {am} e {bm}.",
    },
    en: {
      pruned: "Pruned tree", forest: "Forest", changed: "{n} changed",
      start: "Each cell is one of the 262 people of the test set. These are the answers at the start: nothing has changed yet.",
      say: "Leaving out group {i} of 10. Answers changed: {a} for the pruned tree, {b} for the forest. On average, so far: {am} and {bm}.",
    },
  },
  steps: {
    *run() {
      for (let tenth = 0; tenth <= TENTHS; tenth++) yield { tenth };
    },
    interval: 1500,
  },
  mount(root, { stepper, t }) {
    const twins = element("div", "twins");
    twins.setAttribute("aria-hidden", "true");
    const sides = NAMES.map((name) => {
      const number = element("b"), cells = [...file[name][0]].map(() => element("i"));
      twins.append(element("div", "", element("p", "", t(name), number), element("div", "answers", ...cells)));
      return { name, number, cells };
    });
    root.append(twins);
    return () => {
      const { tenth } = stepper.current;
      for (const { name, number, cells } of sides) {
        changes(file[name][tenth], file[name][0]).forEach((changed, i) => cells[i].toggleAttribute("data-changed", changed));
        number.textContent = t("changed", { n: count(name, tenth) });
      }
    };
  },
  say({ stepper, t, number }) {
    const { tenth } = stepper.current;
    if (!tenth) return t("start");
    const [am, bm] = NAMES.map((name) => number(Array.from({ length: tenth }, (_, i) => count(name, i + 1)).reduce((a, b) => a + b, 0) / tenth, 1));
    return t("say", { i: tenth, a: count("pruned", tenth), b: count("forest", tenth), am, bm });
  },
});
