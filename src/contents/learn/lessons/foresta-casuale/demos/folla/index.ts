// A crowd that votes on question after question: how often the majority is right, counted, next to the calculation.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { ask, majorityRight, most } from "../../crowd";
import { generator } from "../../model";
import { createCanvas, element, keyOf, mark, percent, sign } from "../../view";

const QUESTIONS = 200, P = 0.6;
interface Step {
  rights: boolean[];
  copied: boolean[];
  /** The majority has been right so many times, this one included. */
  won: number;
}

export default defineDemo({
  initial: { n: 11, copy: 0 },
  text: {
    it: {
      right: "ha ragione", wrong: "sbaglia", copied: "ha copiato", counted: "contato", computed: "calcolato", alone: "uno solo", x: "domande", y: "maggioranza giusta, %",
      voters: "Votanti", copies: "Copiano, volte su 10",
      say: "Domanda {q}: {k} su {n} hanno ragione, la maggioranza {verdict}. Finora ha avuto ragione {won} volte su {q}, il {share}%. Il calcolo dice {exact}%.", wins: "ha ragione", loses: "sbaglia",
    },
    en: {
      right: "right", wrong: "wrong", copied: "copied", counted: "counted", computed: "computed", alone: "one alone", x: "questions", y: "majority right, %",
      voters: "Voters", copies: "Copy, times out of 10",
      say: "Question {q}: {k} out of {n} are right, and so the majority is {verdict}. So far it has been right {won} times out of {q}, {share}%. The calculation says {exact}%.", wins: "right", loses: "wrong",
    },
  },
  steps: {
    *run({ n, copy }): Generator<Step> {
      const random = generator(1);
      let won = 0;
      for (let q = 0; q < QUESTIONS; q++) {
        const { rights, copied } = ask(n, P, copy / 10, random);
        yield { rights, copied, won: (won += most(rights) ? 1 : 0) };
      }
    },
    interval: 260,
  },
  mount(root, context) {
    const { store, stepper, t } = context, voters = element("div", "voters"), canvas = createCanvas();
    voters.setAttribute("aria-hidden", "true");
    const exact = () => 100 * majorityRight(store.get().n, P, store.get().copy / 10);
    const plot = createPlot(canvas, {
      x: { min: 0, max: QUESTIONS, step: 50, label: t("x") },
      y: { min: 0, max: 100, step: 20, label: t("y") },
      padding: { left: 32, right: 12, top: 26, bottom: 40 },
      height: () => 180,
      paint(plot) {
        const share = Array.from({ length: stepper.index + 1 }, (_, q) => ({ x: q + 1, y: (100 * stepper.at(q)!.won) / (q + 1) }));
        plot.axes();
        plot.line([{ x: 0, y: 100 * P }, { x: QUESTIONS, y: 100 * P }], { thin: true });
        plot.line([{ x: 0, y: exact() }, { x: QUESTIONS, y: exact() }], { dashed: true });
        plot.line(share);
        plot.points([share.at(-1)!], { shape: "disc", size: 9 });
      },
    }, context);
    const n = createSlider(context, "n", { label: t("voters"), min: 1, max: 51, step: 2 }), copy = createSlider(context, "copy", { label: t("copies"), min: 0, max: 10 });
    for (const { element } of [n, copy]) element.classList.add("inline");
    const copier = mark(1);
    copier.classList.add("copied");
    root.append(
      keyOf([mark(1), t("right")], [mark(0), t("wrong")], [copier, t("copied")], [sign("line"), t("counted")], [sign("dashes"), t("computed")]), voters, canvas, n.element, copy.element,
    );
    return () => {
      const { rights, copied } = stepper.current;
      voters.replaceChildren(...rights.map((right, i) => {
        const el = mark(right ? 1 : 0);
        el.classList.toggle("copied", copied[i]);
        return el;
      }));
      plot.redraw();
      n.update();
      copy.update();
    };
  },
  say(context) {
    const { store, stepper, t } = context, { n, copy } = store.get(), { rights, won } = stepper.current, q = stepper.index + 1;
    return t("say", { q, n, k: rights.filter(Boolean).length, verdict: t(most(rights) ? "wins" : "loses"), won, share: percent(context, won / q), exact: percent(context, majorityRight(n, P, copy / 10)) });
  },
});
