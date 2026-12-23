// Twelve people of the training part and the first trees: whoever is missing from a tree's draw is judged by that tree.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { predict } from "@/scripts/learn/kit/trees/tree";
import { FEW, forestOf, OUT, parts } from "../../forest";
import { element, keyOf, mark, percent, sign, words } from "../../view";

const TREES = 15;
const people = parts.training.slice(0, FEW), forest = () => forestOf(parts.training, 2, 1);
interface Step {
  /** The trees that have voted, and the errors on everyone at the end. */
  trees: number;
  out?: number;
}

export default defineDemo({
  initial: {},
  text: {
    it: {
      ...words.it, seen: "era nell’estrazione: non vota", wrong: "voto sbagliato", votes: "voti", result: "{s}–{m}",
      say: "Albero {i}. Di queste 12 persone, quelle che mancano dalla sua estrazione sono {k}. Vota solo su chi manca.",
      end: "Lo stesso, con 100 alberi e tutte le {n} persone dell’addestramento: {out} errori, il {share}%. È l’errore out-of-bag.",
    },
    en: {
      ...words.en, seen: "was in the draw: no vote", wrong: "wrong vote", votes: "votes", result: "{s}–{m}",
      say: "Tree {i}. Of these 12 people, the number missing from its draw is {k}. It votes only on those who are missing.",
      end: "The same, with 100 trees and all the {n} people of the training set: {out} errors, {share}%. That is the out-of-bag error.",
    },
  },
  steps: {
    *run(): Generator<Step> {
      for (let trees = 1; trees <= TREES; trees++) yield { trees };
      yield { trees: TREES, out: OUT };
    },
    interval: 1100,
  },
  mount(root, context) {
    const { stepper, t } = context, table = element("div", "judges");
    table.setAttribute("aria-hidden", "true");
    const cell = (name: string, ...inside: (string | Node)[]) => element("span", name, ...inside);
    const [seen, wrong] = ["data-seen", "data-wrong"].map((name) => {
      const el = sign("box");
      el.setAttribute(name, "");
      return el;
    });
    const key = keyOf([mark(1), t("survived")], [mark(0), t("died")], [seen, t("seen")], [wrong, t("wrong")]);
    root.append(key, table);
    return () => {
      const { trees, out } = stepper.current, grown = forest().first(trees);
      const heads = Array.from({ length: TREES }, (_, i) => {
        const head = cell("head", String(i + 1));
        head.toggleAttribute("data-now", out === undefined && i === trees - 1);
        return head;
      });
      table.replaceChildren(cell("head"), ...heads, cell("head", t("votes")), cell("head"), ...people.flatMap((person, place) => {
        let yes = 0, no = 0;
        const cells = Array.from({ length: TREES }, (_, i) => {
          const el = cell("cell");
          if (i >= trees) return el;
          if (grown[i].drawn.includes(place)) el.dataset.seen = "";
          else {
            const vote = predict(grown[i].root, person.x);
            if (vote) yes++;
            else no++;
            el.textContent = t(vote ? "s" : "m");
            el.toggleAttribute("data-wrong", vote !== person.y);
          }
          return el;
        });
        const verdict = cell("cell", yes + no ? t(yes > no ? "s" : "m") : "");
        verdict.toggleAttribute("data-wrong", yes + no > 0 && (yes > no ? 1 : 0) !== person.y);
        return [cell("", mark(person.y)), ...cells, cell("", yes + no ? t("result", { s: yes, m: no }) : ""), verdict];
      }));
    };
  },
  say(context) {
    const { stepper, t } = context, { trees, out } = stepper.current, n = parts.training.length;
    if (out !== undefined) return t("end", { n, out, share: percent(context, out / n) });
    const { drawn } = forest().at(trees - 1);
    return t("say", { i: trees, k: people.filter((_, place) => !drawn.includes(place)).length });
  },
});
