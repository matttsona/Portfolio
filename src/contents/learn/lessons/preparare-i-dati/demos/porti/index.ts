// Three ports, each given a number by the reader: on a line the three distances cannot all be the same. In three
// yes-or-no columns they are.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot, type Point } from "@/scripts/learn/kit/plot";
import { oneHot } from "../../model";
import { tall } from "../../view";

const PORTS = ["S", "C", "Q"] as const, PAIRS = [[0, 1], [1, 2], [0, 2]] as const;
const HOT = oneHot([...PORTS], [...PORTS]);
/** The highest number a port can have. */
const TOP = 6;
/** Three places at the same distance from one another, to draw them. */
const CORNERS: Point[] = [{ x: 1.2, y: 1.2 }, { x: 4.8, y: 1.2 }, { x: 3, y: 4.4 }];
interface State {
  code: string;
  S: number;
  C: number;
  Q: number;
}
const distances = ({ code, ...at }: State) => PAIRS.map(([a, b]) => (code === "hot" ? Math.hypot(...HOT[a].map((value, k) => value - HOT[b][k])) : Math.abs(at[PORTS[a]] - at[PORTS[b]])));

export default defineDemo({
  initial: { code: "line", S: 1, C: 2, Q: 3 } as State,
  text: {
    it: { code: "Il porto diventa", line: "Un numero", hot: "Tre colonne sì o no", S: "S, Southampton", C: "C, Cherbourg", Q: "Q, Queenstown", x: "il numero dato al porto", say: "Distanze: S-C {sc}, C-Q {cq}, S-Q {sq}. {then}", all: "Sono tutte uguali: nessun porto sta fra gli altri due.", zero: "Tutte zero: per il modello i tre porti sono lo stesso.", between: "Due uguali, ma la terza è la loro somma: il porto {port} sta in mezzo.", longest: "La più lunga è la somma delle altre due: il porto {port} sta in mezzo.", twin: "Due porti hanno lo stesso numero: per il modello sono uno solo." },
    en: { code: "The port becomes", line: "One number", hot: "Three yes-or-no columns", S: "S, Southampton", C: "C, Cherbourg", Q: "Q, Queenstown", x: "the number given to the port", say: "Distances: S-C {sc}, C-Q {cq}, S-Q {sq}. {then}", all: "They are all the same: no port lies between the other two.", zero: "All zero: to the model the three ports are the same.", between: "Two are the same, but the third is their sum: port {port} lies in between.", longest: "The longest is the sum of the other two: port {port} lies in between.", twin: "Two ports have the same number: to the model they are one." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const hot = () => store.get().code === "hot";
    const plot = createPlot(canvas, {
      x: () => ({ min: -0.4, max: 6.4, step: hot() ? 0 : 1, label: hot() ? "" : t("x") }), y: () => ({ min: 0, max: 5.4, step: 0 }),
      padding: { top: 12, right: 14, bottom: 38, left: 14 }, height: () => tall(context, 400, 190, 260),
      paint(plot) {
        const state = store.get(), far = distances(state);
        if (hot()) {
          PAIRS.forEach(([a, b], i) => {
            const [p, q] = [CORNERS[a], CORNERS[b]];
            plot.line([p, q], { thin: true });
            plot.text(number(far[i], 2), { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, { dy: i === 0 ? 16 : 4 });
          });
          plot.points(CORNERS, { size: 11 });
          PORTS.forEach((port, i) => plot.text(`${port}  ${HOT[i].join(" ")}`, CORNERS[i], { dy: i === 2 ? -12 : 20 }));
          return;
        }
        plot.axes();
        // Each distance on its own level, over the two ports it joins.
        PAIRS.forEach(([a, b], i) => {
          const [from, to] = [state[PORTS[a]], state[PORTS[b]]], y = [2, 3, 4][i];
          for (const x of [from, to]) plot.line([{ x, y: 0 }, { x, y }], { thin: true, dashed: true });
          plot.line([{ x: from, y }, { x: to, y }]);
          plot.text(number(far[i], 1), { x: (from + to) / 2, y }, { dy: -5 });
        });
        plot.points(PORTS.map((port) => ({ x: state[port], y: 0 })), { size: 11 });
        // (Two ports on the same number: their letters side by side.)
        for (const x of new Set(PORTS.map((port) => state[port]))) plot.text(PORTS.filter((port) => state[port] === x).join("+"), { x, y: 0.55 });
      },
    }, context);
    plot.dragX({
      grab(at, touch) {
        if (hot()) return null;
        const [port, near] = PORTS.map((port) => [port, plot.distanceX(at.x, store.get()[port])] as const).reduce((a, b) => (b[1] < a[1] ? b : a));
        return near <= (touch ? 30 : 16) ? { x: store.get()[port], port } : null;
      },
      move: ({ port }, x) => void store.set({ [port]: Math.max(0, Math.min(TOP, Math.round(x))) }),
    });
    const code = createChoice(context, "code", { label: t("code"), options: (["line", "hot"] as const).map((value) => ({ value, text: t(value) })) });
    const sliders = PORTS.map((port) => createSlider(context, port, { label: t(port), min: 0, max: TOP }));
    const knobs = document.createElement("div");
    knobs.className = "knobs";
    knobs.append(...sliders.map(({ element }) => element));
    root.append(code.element, knobs, canvas);
    return () => {
      code.update();
      for (const slider of sliders) slider.update();
      for (const input of knobs.querySelectorAll("input")) input.disabled = hot();
      knobs.toggleAttribute("data-off", hot());
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const state = store.get(), far = distances(state), [sc, cq, sq] = far.map((value) => number(value, 2));
    const middle = PORTS.toSorted((a, b) => state[a] - state[b])[1], sorted = far.toSorted((a, b) => a - b);
    const then = state.code === "hot" ? "all" : !sorted[2] ? "zero" : !sorted[0] ? "twin" : sorted[0] === sorted[1] ? "between" : "longest";
    return t("say", { sc, cq, sq, then: t(then, { port: middle }) });
  },
  goals: {
    equal: (state) => {
      const [a, b, c] = distances(state);
      return a > 0 && Math.abs(a - b) < 1e-9 && Math.abs(b - c) < 1e-9;
    },
  },
});
