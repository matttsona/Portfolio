// The race: a new city at every go, and the total of the three methods against the work done.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { formatNumber } from "@/scripts/learn/kit/format";
import { createPlot, type Shape } from "@/scripts/learn/kit/plot";
import { type Look, middle, racing, type Rival, RIVALS } from "../../scenes";
import { box, createButton, createCanvas, element, inSlices, tall } from "../../view";

interface State {
  /** The cities done, in the order of the draws. */
  cities: Look[][];
  /** Who is running on the next one. */
  busy: string;
  /** The reader has said stop. */
  still: boolean;
}
const INITIAL: State = { cities: [], busy: "", still: false };
const SHAPES: Record<Rival, Shape> = { "k-means": "square", batch: "triangle", e: "disc" }, LEFT = -1.6, RIGHT = 2, HIGH = 100;
const lowestOf = (looks: readonly Look[]) => Math.min(...looks.map(({ total }) => total));
/** % above the lowest total of that city, after so many passes of work: the last look not past them. */
function above(looks: readonly Look[], rival: Rival, passes: number): number | null {
  const last = looks.filter((look) => look.rival === rival && look.passes <= passes * 1.03).at(-1);
  return last ? 100 * (last.total / lowestOf(looks) - 1) : null;
}
const COLUMNS = [0.1, 1, 3, Infinity];

export default defineDemo({
  initial: INITIAL,
  text: {
    it: {
      "k-means": "K-means", batch: "Mini-batch", e: "E-means", one: "Un’altra città", stop: "Ferma", work: "letture dei dati", above: "% sopra il più basso", title: "Per cento sopra il totale più basso, a metà delle città corse", end: "Fine",
      busy: "Città {n}: corre {who}.", idle: "Fermo. Premi «Un’altra città».", first: "Una città. Alla fine: {list}.", say: "Città corse: {n}. Alla fine, a metà: {list}.", none: "–",
    },
    en: {
      "k-means": "K-means", batch: "Mini-batch", e: "E-means", one: "Another city", stop: "Stop", work: "readings of the data", above: "% above the lowest", title: "Per cent above the lowest total, middle of the cities run", end: "End",
      busy: "City {n}: {who} is running.", idle: "Stopped. Press “Another city”.", first: "One city. At the end: {list}.", say: "Cities run: {n}. At the end, in the middle: {list}.", none: "–",
    },
  },
  mount(root, context) {
    const { store, t, locale, signal } = context, canvas = createCanvas();
    const plot = createPlot(canvas, {
      x: { min: LEFT, max: RIGHT, step: 0 }, y: { min: 0, max: HIGH, step: 25 }, padding: { left: 34, right: 10, top: 44, bottom: 40 }, height: () => tall(context, 160, 220, 340),
      paint(plot) {
        plot.axes();
        for (const power of [-1, 0, 1, 2]) {
          plot.line([{ x: power, y: 0 }, { x: power, y: HIGH }], { thin: true, dashed: true });
          plot.text(formatNumber(10 ** power, locale), { x: power, y: 0 }, { dy: 16, align: power === 2 ? "right" : "center" });
        }
        plot.text(t("work"), { x: RIGHT, y: 0 }, { dy: 33, align: "right" });
        const px = (RIGHT - LEFT) / (canvas.clientWidth - 44);
        plot.text(t("above"), { x: LEFT - 34 * px, y: HIGH }, { dy: -32, align: "left" });
        let at = LEFT - 26 * px;
        for (const rival of RIVALS) {
          plot.points([{ x: at, y: HIGH * 1.055 }], { shape: SHAPES[rival], size: 9 });
          plot.text(t(rival), { x: at + 9 * px, y: HIGH * 1.055 }, { align: "left", dy: 4 });
          at += (22 + 6.7 * t(rival).length + Math.max(0, Math.min(16, (canvas.clientWidth - 240) / 3))) * px;
        }
        const looks = store.get().cities.at(-1) ?? [], lowest = lowestOf(looks);
        for (const rival of RIVALS) {
          const way = looks.filter((look) => look.rival === rival).map(({ passes, total }) => ({ x: Math.log10(passes), y: Math.min(HIGH, 100 * (total / lowest - 1)) }));
          plot.line(way, { dashed: rival === "batch" });
          plot.points(way, { shape: SHAPES[rival], size: 8, packed: true });
        }
      },
    }, context);
    const table = element("table", "many-table"), body = table.createTBody();
    table.setAttribute("aria-label", t("title"));
    table.createTHead().insertRow().append(element("td"), ...COLUMNS.map((passes) => Object.assign(element("th", "", passes === Infinity ? t("end") : formatNumber(passes, locale)), { scope: "col" })));
    const lines = RIVALS.map((rival) => {
      const line = body.insertRow();
      line.append(Object.assign(element("th", "", t(rival)), { scope: "row" }));
      return { rival, cells: COLUMNS.map(() => line.insertCell()) };
    });
    context.more.append(element("p", "", `${t("title")}.`), table);
    let stopping: (() => void) | null = null;
    function start(): void {
      if (stopping) return;
      const { cities } = store.get(), looks: Look[] = [];
      stopping = inSlices(racing(cities.length + 1, (look) => looks.push(look)), {
        each: (busy) => store.get().busy !== busy && store.set({ busy }),
        done() {
          stopping = null;
          store.set({ cities: [...cities, looks], busy: "" });
        },
      });
      store.set({ busy: "k-means", still: false });
    }
    const one = createButton(context, t("one"), start), stop = createButton(context, t("stop"), () => store.set({ busy: "", still: true }));
    root.append(canvas, box("many-row", one, stop));
    signal.addEventListener("abort", () => stopping?.(), { once: true });
    return () => {
      const { cities, busy, still } = store.get();
      if (stopping && !busy) {
        stopping();
        stopping = null;
      }
      plot.redraw();
      for (const { rival, cells } of lines) COLUMNS.forEach((passes, i) => {
        const values = cities.flatMap((looks) => above(looks, rival, passes) ?? []);
        cells[i].textContent = values.length ? formatNumber(middle(values), locale, 1) : t("none");
      });
      // The first city comes by itself. (After this change, not inside it.)
      if (!stopping && !still && (busy || !cities.length)) window.setTimeout(() => signal.aborted || start());
      one.setAttribute("aria-disabled", String(!!stopping));
      stop.setAttribute("aria-disabled", String(!stopping));
    };
  },
  say({ store, t, locale }) {
    const { cities, busy } = store.get();
    if (busy) return t("busy", { n: cities.length + 1, who: t(busy as Rival) });
    if (!cities.length) return t("idle");
    const list = RIVALS.map((rival) => `${t(rival)} ${formatNumber(middle(cities.map((looks) => above(looks, rival, Infinity)!)), locale, 1)}%`).join(", ");
    return t(cities.length === 1 ? "first" : "say", { n: cities.length, list });
  },
  goals: { five: ({ cities }) => cities.length >= 5 },
});
