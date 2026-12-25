// Four programs timed for real while their data double: the reader looks for the law of each, and the law draws the
// times it would have, starting from the first one measured.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot, type Point } from "@/scripts/learn/kit/plot";
import { growth, type Law, type Program, PROGRAMS } from "../../samples";
import { brief, tall } from "../../view";

const NAMES = Object.keys(PROGRAMS) as Program[];
const LAWS: Partial<Record<Law, string>> = { log: "log₂ n", n: "n", nlog: "n log₂ n", n2: "n²" };
type State = Record<Program | "program", string>;
const nowOf = (state: Readonly<State>) => {
  const program = state.program as Program, { from, times, unit, law } = PROGRAMS[program];
  return { program, picked: state[program] as Law | "", law, unit, points: times.map((time, i) => ({ n: from * 2 ** i, time })) };
};

export default defineDemo({
  initial: { program: "A", A: "", B: "", C: "", D: "" } as State,
  text: {
    it: {
      program: "Programma", law: "Legge", x: "dati, in migliaia", y: "tempo, {unit}",
      none: "Programma {program}. A ogni raddoppio dei dati il tempo si moltiplica per: {each}.",
      wrong: "Con {law} il tempo dell’ultimo punto sarebbe {expected} volte quello del primo. Invece è {measured} volte.",
      right: "Sì, {law}: dal primo all’ultimo punto {expected} volte previste, {measured} misurate. {what}",
      A: "Il programma A cerca il numero più alto di un elenco.", B: "Il programma B calcola tutte le distanze fra n punti.", C: "Il programma C cerca un numero in un elenco ordinato, a metà ogni volta.", D: "Il programma D mette in ordine un elenco.",
    },
    en: {
      program: "Program", law: "Law", x: "items, in thousands", y: "time, {unit}",
      none: "Program {program}. Every time the data doubles, the time is multiplied by: {each}.",
      wrong: "With {law} the time of the last point would be {expected} times that of the first. Instead it is {measured} times.",
      right: "Yes, {law}: from the first point to the last, {expected} times expected and {measured} measured. {what}",
      A: "Program A looks for the highest number in a list.", B: "Program B works out all the distances between n points.", C: "Program C looks for a number in an ordered list, halving each time.", D: "Program D puts a list in order.",
    },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const now = () => nowOf(store.get()), end = () => 1.06 * now().points.at(-1)!.n, top = () => 1.15 * now().points.at(-1)!.time;
    const plot = createPlot(canvas, {
      x: () => ({ min: 0, max: end() / 1000, label: t("x") }), y: () => ({ min: 0, max: top(), label: t("y", { unit: now().unit }) }),
      padding: { top: 26, right: 14, bottom: 38, left: 38 }, height: () => tall(context, 430, 180, 300),
      paint(plot) {
        const { picked, points } = now(), [first] = points, curve: Point[] = [];
        plot.axes();
        if (picked) {
          for (let n = first.n; n <= end(); n += end() / 300) {
            const y = first.time * growth(picked, first.n, n);
            if (y > top()) break;
            curve.push({ x: n / 1000, y });
          }
          plot.line(curve, { dashed: true });
        }
        plot.points(points.map(({ n, time }) => ({ x: n / 1000, y: time })), { size: 9 });
      },
    }, context);
    const program = createChoice(context, "program", { label: t("program"), options: NAMES.map((value) => ({ value, text: value })) });
    program.element.classList.add("letters");
    const laws = NAMES.map((name) => {
      const choice = createChoice(context, name, { label: t("law"), options: Object.entries(LAWS).map(([value, text]) => ({ value, text })) });
      choice.element.classList.add("four");
      return { name, choice };
    });
    // (Only the laws of the program on screen are in the page.)
    const shown = document.createElement("div");
    root.append(program.element, shown, canvas);
    return () => {
      program.update();
      for (const { name, choice } of laws) {
        choice.update();
        if (name === store.get().program && shown.firstChild !== choice.element) shown.replaceChildren(choice.element);
      }
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const { program, picked, law, points } = nowOf(store.get()), first = points[0], last = points.at(-1)!;
    if (!picked) return t("none", { program, each: points.slice(1).map(({ time }, i) => (time / points[i].time).toFixed(1).replace(".", locale === "it" ? "," : ".")).join("; ") });
    const words = { law: LAWS[picked]!, expected: brief(growth(picked, first.n, last.n), locale), measured: brief(last.time / first.time, locale), what: t(program) };
    return t(picked === law ? "right" : "wrong", words);
  },
  goals: { all: (state) => NAMES.every((name) => state[name] === PROGRAMS[name].law) },
});
