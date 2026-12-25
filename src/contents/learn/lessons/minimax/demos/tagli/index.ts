// Alpha-beta on the small tree, one branch at a time: the two numbers it carries, and the branches it skips.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { FIRST_END, isYours, type Look, look, POINTS } from "../../samples";
import { createKey, createTree, element } from "../../view";

const parent = (node: number) => node >> 1;
/** Skipped, or under a position that is. */
const isCut = ({ cut }: Look, node: number): boolean => node > 0 && (cut.includes(node) || isCut({ cut } as Look, parent(node)));

export default defineDemo({
  initial: { points: POINTS },
  text: {
    it: {
      tree: "L’albero di prima, con quello che la ricerca sa a questo passo", yours: "scegli tu", other: "sceglie l’altro",
      end: "Finale: {what}", knot: "Posizione {who}: {what}", you: "tua", its: "dell’altro", skipped: "saltato", unseen: "non ancora guardato", asked: "ancora aperta", worth: "finora {n}", points: "{n} punti",
      start: "Si parte dall’alto. Nessuno dei due si è ancora assicurato niente: α è −∞ e β è ∞.", reach: "Si scende in una posizione {who}. Eredita i due numeri da quella sopra: α = {a}, β = {b}.",
      most: "Un ramo vale {v}. Scegli tu e tieni il più alto: {best}.", least: "Un ramo vale {v}. Sceglie l’altro e tiene il più basso: {best}.", alpha: "α diventa {a}.", beta: "β diventa {b}.",
      cutYours: "Qui avresti almeno {best}, ma più su l’altro ha già un {b}: non ti farà arrivare qui. Il resto si salta.", cutOther: "Qui avresti al massimo {best}, ma più su tu hai già un {a}: non verrai qui. Il resto si salta.",
      done: "Fine: {n} finali guardati su 8, e in cima c’è {best}, come a mano.",
    },
    en: {
      tree: "The tree of before, with what the search knows at this step", yours: "you choose", other: "the other chooses",
      end: "Ending: {what}", knot: "Position where {who}: {what}", you: "you choose", its: "the other chooses", skipped: "skipped", unseen: "not looked at yet", asked: "still open", worth: "{n} so far", points: "{n} points",
      start: "It starts at the top. Neither side has made sure of anything yet: α is −∞ and β is ∞.", reach: "Down into a position where {who}. It inherits the two numbers from the one above: α = {a}, β = {b}.",
      most: "One branch is worth {v}. You choose and keep the highest: {best}.", least: "One branch is worth {v}. The other chooses and keeps the lowest: {best}.", alpha: "α becomes {a}.", beta: "β becomes {b}.",
      cutYours: "Here you would have at least {best}, but higher up the other already has a {b}: you will not be let in here. The rest is skipped.", cutOther: "Here you would have at most {best}, but higher up you already have a {a}: you will not come here. The rest is skipped.",
      done: "The end: {n} endings looked at out of 8, and at the top there is {best}, as by hand.",
    },
  },
  steps: {
    *run({ points }) {
      yield* look(points);
    },
    interval: 2400,
  },
  mount(root, context) {
    const { store, stepper, t, number } = context, readout = element("p", "game-pair"), signs = ["alpha", "beta"].map((name) => {
      const item = element("span"), sign = element("i", "", name === "alpha" ? "α" : "β"), value = element("b");
      item.dataset.symbol = name;
      item.append(sign, value);
      readout.append(item);
      return value;
    });
    const tree = createTree(context, t("tree"), (node) => {
      const step = stepper.current, { found } = step, known = found[node], cut = isCut(step, node), on = node === step.node, reached = on || known !== undefined || isAbove(node, step.node);
      const text = node >= FIRST_END ? String(store.get().points[node - FIRST_END]) : known === undefined ? (reached ? "?" : "") : number(known);
      const what = cut ? t("skipped") : !reached ? t("unseen") : node >= FIRST_END ? t("points", { n: known }) : known === undefined ? t("asked") : t("worth", { n: known });
      return { text, cut, now: on, off: !reached, chosen: false, label: node >= FIRST_END ? t("end", { what }) : t("knot", { who: t(isYours(node) ? "you" : "its"), what }) };
    });
    root.append(createKey(t("yours"), t("other")), readout, tree.element);
    return () => {
      const { alpha, beta } = stepper.current;
      signs[0].textContent = `= ${number(alpha)}`;
      signs[1].textContent = `= ${number(beta)}`;
      tree.update();
    };
  },
  say({ stepper, t }) {
    const { node, alpha: a, beta: b, best, branch, found } = stepper.current, yours = isYours(node);
    if (!branch) return stepper.index ? t("reach", { who: t(yours ? "you" : "its"), a, b }) : t("start");
    const said = t(yours ? "most" : "least", { v: found[branch], best });
    if (stepper.done) return `${said} ${t("done", { n: Object.keys(found).filter((name) => +name >= FIRST_END).length, best })}`;
    if (a >= b) return `${said} ${t(yours ? "cutYours" : "cutOther", { best, a, b })}`;
    const before = stepper.at(stepper.index - 1)!, moved = before.node === node ? before : stepper.at(entered(stepper, node))!;
    if (yours ? a > moved.alpha : b < moved.beta) return `${said} ${t(yours ? "alpha" : "beta", { a, b })}`;
    return said;
  },
});

/** Is `high` on the way from the top to `low`? */
const isAbove = (high: number, low: number): boolean => low > 0 && (high === low || isAbove(high, parent(low)));
/** The last step, before this one, spent on this position. */
function entered({ index, at }: { index: number; at(i: number): Look | undefined }, node: number): number {
  let step = index - 1;
  while (step > 0 && at(step)!.node !== node) step--;
  return step;
}
