// The genetic algorithm on eight queens: how each child of the first generation is made, then a generation at a time.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { bestOf } from "../../model";
import { attacks, GENERATIONS, live, PEOPLE, QUEENS } from "../../samples";
import { createLine, drawn, element, row } from "../../view";

export default defineDemo({
  initial: { seed: 10 },
  text: {
    it: {
      board: "La scacchiera di {genes}", seed: "Sorteggio", child: "Figlio", hits: "attacchi", hitsOne: "attacco",
      start: "Otto stringhe a sorte. La migliore è {genes}, con {cost}: è quella sulla scacchiera. Passa così com’è alla generazione dopo. Poi nascono sette figli.",
      made: "Figlio {number}: {cut} da {a}, le altre da {b}.", cutOne: "la prima cifra", cut: "le prime {n} cifre", same: "Nessuna mutazione.", mutated: "Mutazione: la cifra {spot} diventa {digit}.", again: "Mutazione a vuoto: alla cifra {spot} esce di nuovo {digit}.", cost: "Ha {cost}.",
      generation: "Generazione {n}. La migliore è {genes}, con {cost}. Stringhe diverse: {kinds} su {all}.", solved: "Nessuna regina ne attacca un’altra: problema risolto.", tired: "Ci fermiamo qui, senza soluzione.",
    },
    en: {
      board: "The board of {genes}", seed: "Draw", child: "Child", hits: "attacks", hitsOne: "attack",
      start: "Eight strings at random. The best is {genes}, with {cost}: it is the one on the board. It passes as it is to the next generation. Then seven children are born.",
      made: "Child {number}: {cut} from {a}, the others from {b}.", cutOne: "the first digit", cut: "the first {n} digits", same: "No mutation.", mutated: "Mutation: digit {spot} becomes {digit}.", again: "An idle mutation: digit {spot} comes out as {digit} again.", cost: "It has {cost}.",
      generation: "Generation {n}. The best is {genes}, with {cost}. Different strings: {kinds} out of {all}.", solved: "No queen attacks another: problem solved.", tired: "We stop here, without a solution.",
    },
  },
  steps: { run: ({ seed }) => live(seed), interval: 1500 },
  mount(root, context) {
    const { stepper, t } = context, lines = Array.from({ length: PEOPLE }, (_, i) => createLine(String(i + 1))), born = createLine(t("child"));
    const board = drawn("svg", { viewBox: `-0.05 -0.05 ${QUEENS + 0.1} ${QUEENS + 0.1}`, class: "local-board", role: "img" });
    for (let i = 0; i < QUEENS * QUEENS; i++) if ((i + Math.floor(i / QUEENS)) % 2) drawn("rect", { x: i % QUEENS, y: Math.floor(i / QUEENS), width: 1, height: 1, class: "dark" }, board);
    drawn("rect", { width: QUEENS, height: QUEENS, class: "edge" }, board);
    const threats = drawn("path", { class: "threats" }, board), queens = drawn("g", {}, board);
    born.element.classList.add("born");
    const seed = createSlider(context, "seed", { label: t("seed"), min: 1, max: 20 });
    root.append(row("local-people", row("local-list", ...lines.map(({ element }) => element), born.element), board as unknown as HTMLElement), seed.element);
    return () => {
      const { kind, people, child } = stepper.current, best = bestOf(people), genes = child?.genes ?? best.genes;
      seed.update();
      lines.forEach(({ element, update }, i) => {
        const { genes, cost } = people[i], first = child?.a === i, second = child?.b === i;
        update(genes.map((digit, at) => ({ text: String(digit), other: second && at >= child!.cut, fresh: false })), String(cost));
        element.toggleAttribute("data-parent", first || second);
        element.toggleAttribute("data-best", kind !== "child" && people[i] === best);
      });
      born.update(child ? child.genes.map((digit, at) => ({ text: String(digit), other: at >= child.cut, fresh: at === child.spot })) : Array.from({ length: QUEENS }, () => ({ text: "·" })), child ? String(child.cost) : "");
      born.element.toggleAttribute("data-idle", !child);
      board.setAttribute("aria-label", t("board", { genes: genes.join("") }));
      const place = (column: number) => `${column + 0.5} ${QUEENS - genes[column] + 0.5}`;
      threats.setAttribute("d", genes.flatMap((digit, a) => genes.flatMap((other, b) => (b > a && (digit === other || Math.abs(digit - other) === b - a) ? [`M${place(a)}L${place(b)}`] : []))).join(""));
      queens.replaceChildren(...genes.map((_, column) => drawn("circle", { cx: column + 0.5, cy: QUEENS - genes[column] + 0.5, r: 0.3 })));
    };
  },
  say({ stepper, t }) {
    const { kind, generation, people, child } = stepper.current, cost = (n: number) => `${n} ${t(n === 1 ? "hitsOne" : "hits")}`;
    if (child) {
      const { number, cut, a, b, spot, genes, crossed } = child, digit = genes[spot];
      const change = spot < 0 ? t("same") : t(digit === crossed[spot] ? "again" : "mutated", { spot: spot + 1, digit });
      return [t("made", { number, cut: cut === 1 ? t("cutOne") : t("cut", { n: cut }), a: a + 1, b: b + 1 }), change, t("cost", { cost: cost(attacks(genes)) })].join(" ");
    }
    const best = bestOf(people), genes = best.genes.join("");
    if (kind === "start") return t("start", { genes, cost: cost(best.cost) });
    const said = t("generation", { n: generation, genes, cost: cost(best.cost), kinds: new Set(people.map(({ genes }) => genes.join())).size, all: PEOPLE });
    return best.cost === 0 ? `${said} ${t("solved")}` : generation === GENERATIONS ? `${said} ${t("tired")}` : said;
  },
});
