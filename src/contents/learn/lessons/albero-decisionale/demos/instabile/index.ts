// The first three levels learned ten times more, each time without a different tenth of the training people.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { predict } from "@/scripts/learn/kit/trees/tree";
import { SEED } from "@/scripts/learn/kit/trees/passengers";
import { changed, fullTree, withoutTenth } from "../../trees";
import { createTree, element, words } from "../../view";

const TENTHS = 10;
const trees = Array.from({ length: TENTHS + 1 }, (_, tenth) => withoutTenth(tenth));
const base = trees[0].root;
const { validation } = fullTree(SEED);

export default defineDemo({
  initial: {},
  text: {
    it: {
      ...words.it, all: "Tutte le {n} persone dell’addestramento: è l’albero di partenza.",
      say: "Fuori il gruppo {tenth} di 10, restano {n} persone: {what} rispetto all’albero di partenza. Sulle {m} persone della validazione i due alberi danno risposte diverse {d}.",
      none: "nessuna domanda cambia", one: "cambia 1 domanda", many: "cambiano {k} domande", never: "0 volte", once: "1 volta", times: "{n} volte", key: "Fondo pieno: domanda cambiata", bar: "Barra: quanti sopravvissero",
    },
    en: {
      ...words.en, all: "All the {n} people of the training set: this is the starting tree.",
      say: "Leaving out group {tenth} of 10, {n} people remain: {what} from the starting tree. On the {m} people of the validation set the two trees give different answers {d}.",
      none: "no question changes", one: "1 question changes", many: "{k} questions change", never: "0 times", once: "once", times: "{n} times", key: "Solid background: a changed question", bar: "Bar: how many survived",
    },
  },
  steps: {
    *run() {
      for (let tenth = 0; tenth <= TENTHS; tenth++) yield { tenth };
    },
    interval: 2200,
  },
  mount(root, context) {
    const tree = createTree(context);
    root.append(element("p", "demo-key", element("span", "", context.t("bar")), element("span", "", context.t("key"))), tree.element);
    return () => {
      const { root, nodes } = trees[context.stepper.current.tenth];
      tree.update(nodes, { counts: true, apart: new Set(changed(root, base)) });
    };
  },
  say(context) {
    const { t: text } = context, { tenth } = context.stepper.current, { root, size } = trees[tenth], k = changed(root, base).length;
    if (!tenth) return text("all", { n: size });
    const d = validation.filter(({ x }) => predict(root, x) !== predict(base, x)).length;
    return text("say", { tenth, n: size, what: k === 0 ? text("none") : k === 1 ? text("one") : text("many", { k }), m: validation.length, d: d === 0 ? text("never") : d === 1 ? text("once") : text("times", { n: d }) });
  },
});
