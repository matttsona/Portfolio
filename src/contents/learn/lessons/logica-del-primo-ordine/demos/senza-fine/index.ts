// Two sets of clauses from which the empty one does not come: one search ends, the other goes on for ever.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { writeClause } from "../../formula";
import { prove, type Step } from "../../model";
import { type Problem, PROBLEMS } from "../../samples";
import { drawn, element, nameIn, whole } from "../../view";

/** Where we stop it. */
const MOST = 60;
const WIDTH = 360, HEIGHT = 120;

export default defineDemo({
  initial: { problem: "lacking" },
  text: {
    it: {
      problem: "Le premesse", lacking: "Manca il triangolo", row: "La fila",
      lacking_words: "Come prima, ma senza «ogni triangolo è pieno». C’è una figura piena?", row_words: "Ogni figura ne ha una alla sua destra. Se b è a destra di a, e c è a destra di b, allora c è a destra di a. C’è una figura a destra di sé stessa?",
      chart: "Clausole in attesa, giro per giro", taken: "Presa", none: "nessuna", rounds: "giri", most: "{n} in attesa",
      start: "Clausole date: {n}. Guarda quante restano in attesa.", step: "Giro {n}. Clausole fatte: {made}. In attesa: {waiting}.",
      ended: " Non c’è più niente da provare e la clausola vuota non è uscita: la conclusione non segue.", stopped: " Qui la fermiamo noi. La macchina andrebbe avanti.",
    },
    en: {
      problem: "The premises", lacking: "No triangle", row: "The row",
      lacking_words: "As before, but without “every triangle is filled”. Is there a filled figure?", row_words: "Every figure has one to its right. If b is to the right of a, and c is to the right of b, then c is to the right of a. Is there a figure to the right of itself?",
      chart: "Clauses waiting, round by round", taken: "Taken", none: "none", rounds: "rounds", most: "{n} waiting",
      start: "Clauses given: {n}. Watch how many are left waiting.", step: "Round {n}. Clauses made: {made}. Waiting: {waiting}.",
      ended: " There is nothing left to try and the empty clause has not come out: the conclusion does not follow.", stopped: " Here we stop it. Left alone, it would go on.",
    },
  },
  steps: {
    run: ({ problem }) => prove(PROBLEMS[problem as Problem], "short", MOST),
    inputs: ["problem"],
    interval: 350,
  },
  mount(root, context) {
    const { store, stepper, t, locale } = context;
    const problem = createChoice(context, "problem", { label: t("problem"), options: (["lacking", "row"] as const).map((value) => ({ value, text: t(value) })) });
    const words = element("p", "rule"), now = element("dl", "now single"), figure = element("div", "waiting"), top = element("span", "most"), foot = element("span", "rounds", `${MOST} ${t("rounds")}`);
    const chart = drawn("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, preserveAspectRatio: "none", role: "img" }), path = drawn("path", { class: "pile" }), dots = drawn("pattern", { id: "waiting-dots", width: 3, height: 3, patternUnits: "userSpaceOnUse" });
    chart.setAttribute("aria-label", t("chart"));
    dots.append(drawn("rect", { width: 1.5, height: 1.5 }), drawn("rect", { x: 1.5, y: 1.5, width: 1.5, height: 1.5 }));
    const defs = drawn("defs");
    defs.append(dots);
    chart.append(defs, path);
    figure.append(top, chart, foot);
    root.append(problem.element, words, now, figure);
    return () => {
      const which = store.get().problem as "lacking" | "row", steps = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i) as Step), lines = steps.flatMap(({ made }) => made), { taken } = steps.at(-1)!;
      problem.update();
      words.textContent = t(`${which}_words`);
      const line = element("dd");
      if (taken < 0) line.textContent = t("none");
      else line.append(element("b", "", `${taken + 1}`), " ", element("code", "", whole(writeClause(lines[taken].clause, nameIn(locale)))));
      now.replaceChildren(element("dt", "", t("taken")), line);
      // (Twenty at least: with a few clauses the first columns would already touch the top.)
      const most = Math.max(20, ...steps.map(({ waiting }) => waiting)), wide = WIDTH / (MOST + 1);
      top.textContent = t("most", { n: most });
      path.setAttribute("d", steps.map(({ waiting }, i) => {
        const high = (waiting / most) * (HEIGHT - 2);
        return `M${i * wide} ${HEIGHT}v${-high}h${wide}v${high}z`;
      }).join(""));
    };
  },
  say({ store, stepper, t }) {
    const n = stepper.index, given = PROBLEMS[store.get().problem as Problem].length;
    if (!n) return t("start", { n: given });
    const made = Array.from({ length: n + 1 }, (_, i) => (stepper.at(i) as Step).made.length).reduce((sum, some) => sum + some, -given), { waiting } = stepper.current as Step;
    return t("step", { n, made, waiting }) + (!waiting ? t("ended") : n === MOST ? t("stopped") : "");
  },
});
