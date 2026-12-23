// All the penguins in three groups; then, for once, the answer that was kept apart.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { ALL, fromScale, SCALED, SPECIES, toScale, type Species } from "../../penguins";
import { createRun, runWords, sayRound } from "../../running";
import { atRandom, draws } from "../../starts";
import { beside, createTable, drawPoints, isWide, MANY, share } from "../../view";
import { rounds } from "../../walk";

const KINDS: Species[] = ["A", "C", "G"];
const known = SPECIES.map((s) => KINDS.indexOf(s));

export default defineDemo({
  initial: { seed: 1, view: "groups" },
  text: {
    it: { ...runWords.it, seed: "Sorteggio", view: "Che cosa mostrare", groups: "Gruppi", species: "Specie", group: "gruppo", A: "Adelia", C: "Antartico", G: "Papua", table: "Quanti pinguini di ogni specie in ogni gruppo", kinds: "Ora le forme sono le specie: cerchi gli Adelia, triangoli gli antartici, quadrati i papua. Le linee sono ancora i confini di k-means." },
    en: { ...runWords.en, seed: "Draw", view: "What to show", groups: "Groups", species: "Species", group: "group", A: "Adélie", C: "Chinstrap", G: "Gentoo", table: "How many penguins of each species in each group", kinds: "Now the shapes are the species: discs for Adélie, triangles for chinstrap, squares for Gentoo. The lines are still the borders of k-means." },
  },
  steps: { run: ({ seed }) => rounds(SCALED, atRandom(SCALED, 3, draws(seed))), inputs: ["seed"], interval: 1100 },
  mount(root, context) {
    const { store, stepper, t: text } = context, open = () => store.get().view === "species";
    const { field, update } = createRun(context, {
      box: MANY, points: () => ALL, from: fromScale, to: toScale, size: 6, height: () => share(context, isWide() ? 310 : 390, 220, 420),
      marks: (field) => open() && (drawPoints(field, ALL, known, 6), true),
    });
    const seed = createSlider(context, "seed", { label: text("seed"), min: 1, max: 20 });
    const view = createChoice(context, "view", { label: text("view"), options: [{ value: "groups", text: text("groups") }, { value: "species", text: text("species") }] });
    const table = createTable([text("group"), ...KINDS.map((kind) => text(kind))], text("table"));
    root.append(field.canvas, beside("knobs", view.element, seed.element));
    context.more.append(table.element);
    return () => {
      const { groups, kind } = stepper.current;
      seed.update();
      view.update();
      table.element.hidden = !open() || kind === "start";
      table.update([0, 1, 2].map((g) => [String(g + 1), ...KINDS.map((_, s) => String(groups.filter((other, i) => other === g && known[i] === s).length))]));
      update();
    };
  },
  say: (context) => (context.store.get().view === "species" ? `${sayRound(context)} ${context.t("kinds")}` : sayRound(context)),
});
