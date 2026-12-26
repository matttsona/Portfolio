// The race: the same tables for the three ways, one draw after another on the reader's own device.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { formatNumber } from "@/scripts/learn/kit/format";
import { createPlot, type Shape } from "@/scripts/learn/kit/plot";
import { GONE, type Race, racing, type Run, type Way, WAYS } from "../../race";
import { middle, SIZES } from "../../samples";
import { big, box, createButton, createCanvas, element, inSlices, many, tall, timeOf } from "../../view";

interface State {
  grows: string;
  kind: string;
  rule: string;
  /** The draws run so far, in any race. */
  runs: (Run & { race: string; draw: number })[];
  /** Under way: this run of this draw. */
  busy: { race: string; draw: number; size: number; way: Way } | null;
  /** The reader has said stop. */
  still: boolean;
}
const INITIAL: State = { grows: "rows", kind: "loose", rule: "rough", runs: [], busy: null, still: false };
const SHAPES: Record<Way, Shape> = { formula: "square", descent: "ring", batches: "triangle" }, LOW = -2, HIGH = 4;
const nameOf = ({ grows, kind, rule }: Pick<State, "grows" | "kind" | "rule">) => `${grows} ${kind} ${rule}`;
/** ms, on an axis of powers of ten. */
const placeOn = (ms: number) => Math.max(LOW, Math.min(HIGH, Math.log10(ms)));
/** What the reader sees of one way on one table: the middle of the draws. */
function summary(runs: readonly Run[], size: number, way: Way) {
  const all = runs.filter((run) => run.size === size && run.way === way), arrived = all.every((run) => run.arrived);
  return all.length ? { arrived, ms: middle(all.map(({ ms }) => ms)), steps: middle(all.map(({ steps }) => steps)), work: middle(all.map(({ work }) => work)), left: middle(all.map(({ left }) => left)) } : null;
}

export default defineDemo({
  initial: INITIAL,
  text: {
    it: {
      grows: "Crescono", rows: "Righe", columns: "Colonne", kind: "Colonne", loose: "Slegate", alike: "Somiglianti", rule: "Arrivo", rough: "Buono", exact: "Identico", one: "Un altro", stop: "Ferma",
      formula: "Formula", descent: "Discesa", batches: "Mini-batch", time: "tempo", work: "prodotti", steps: "passi", title: "Passi, lavoro e tempo",
      sizerows: "{n} righe", sizecolumns: "{n} colonne", shape: "{rows} righe, {columns} colonne",
      busy: "Sorteggio {draw}, {size}: {way}.", idle: "Fermo. Premi «Un altro» per ripartire.",
      draws: "{size}, a metà di {draws} sorteggi. {list}.", draw: "{size}, un sorteggio. {list}.", done: "{way} {time}", late: "{way} non arrivata in {time}", across: "righe", over: "colonne",
      note: "La croce: non è arrivata. Nella tabella più grande, il peso peggiore è ancora a {left} da quello della formula.", gone: "La croce: è scappata. Il tasso andava bene sugli altri sorteggi, ma per questo è troppo alto, e i pesi crescono senza fine.",
    },
    en: {
      grows: "Growing", rows: "Rows", columns: "Columns", kind: "Columns", loose: "Unrelated", alike: "Similar", rule: "Finish", rough: "Good", exact: "Identical", one: "One more", stop: "Stop",
      formula: "Formula", descent: "Descent", batches: "Mini-batches", time: "time", work: "products", steps: "steps", title: "Steps, work and time",
      sizerows: "{n} rows", sizecolumns: "{n} columns", shape: "{rows} rows, {columns} columns",
      busy: "Draw {draw}, {size}: {way}.", idle: "Stopped. Press “One more” to start again.",
      draws: "{size}, middle of {draws} draws. {list}.", draw: "{size}, one draw. {list}.", done: "{way} {time}", late: "{way} not there after {time}", across: "rows", over: "columns",
      note: "The cross: it has not arrived. In the largest table, the worst weight is still {left} away from that of the formula.", gone: "The cross: it ran away. The rate was right on the other draws, but for this one it is too large, and the weights grow without end.",
    },
  },
  mount(root, context) {
    const { store, t, locale, signal } = context, canvas = createCanvas();
    const here = () => store.get().runs.filter(({ race }) => race === nameOf(store.get()));
    const plot = createPlot(canvas, {
      x: { min: -0.45, max: 2.45, step: 0 }, y: { min: LOW, max: HIGH, step: 0 }, height: () => tall(context, 400, 170, 270), padding: { left: 56, right: 4, top: 30, bottom: 26 },
      paint(plot) {
        plot.axes();
        for (let power = LOW; power <= HIGH; power++) {
          if (power > LOW) plot.line([{ x: -0.45, y: power }, { x: 2.45, y: power }], { thin: true, dashed: true });
          if (power % 2 === 0 || power === 3) plot.text(timeOf(10 ** power, locale), { x: -0.48, y: power }, { align: "right", dy: 4 });
        }
        const { grows } = store.get(), isRows = grows === "rows";
        plot.text(t(isRows ? "across" : "over"), { x: -0.48, y: LOW }, { align: "right", dy: 20 });
        SIZES[grows as Race["grows"]].forEach(([n, d], size) => plot.text(big(isRows ? n : d, locale), { x: size, y: LOW }, { dy: 20 }));
        const runs = here(), px = 2.9 / (canvas.clientWidth - 60), gap = Math.max(5, Math.min(32, (canvas.clientWidth - 220) / 3));
        // The names, one after the other from the left edge: 6.2 px a letter.
        let at = -0.45 - 48 * px;
        WAYS.forEach((way) => {
          plot.points([{ x: at, y: HIGH + 0.62 }], { shape: SHAPES[way], size: 10 });
          plot.text(t(way), { x: at + 8 * px, y: HIGH + 0.62 }, { align: "left", dy: 4 });
          at += (18 + 6.2 * t(way).length + gap) * px;
          const all = [0, 1, 2].flatMap((size) => {
            const now = summary(runs, size, way);
            return now ? [{ x: size, y: placeOn(now.ms), arrived: now.arrived }] : [];
          });
          plot.line(all, { dashed: way === "batches", thin: way === "descent" });
          plot.points(runs.filter((run) => run.way === way).map(({ size, ms }) => ({ x: size, y: placeOn(ms) })), { shape: SHAPES[way], size: 5, packed: true, quiet: true });
          plot.points(all.filter(({ arrived }) => arrived), { shape: SHAPES[way], size: 11, packed: true });
          plot.points(all.filter(({ arrived }) => !arrived), { shape: "cross", size: 11, packed: true });
        });
      },
    }, context);
    const choice = (key: "grows" | "kind" | "rule", options: ("rows" | "columns" | "loose" | "alike" | "rough" | "exact")[]) => createChoice(context, key, { label: t(key), options: options.map((value) => ({ value, text: t(value) })) });
    const choices = [choice("grows", ["rows", "columns"]), choice("kind", ["loose", "alike"]), choice("rule", ["rough", "exact"])];

    const table = element("table", "race-table"), note = element("p");
    table.setAttribute("aria-label", t("title"));
    table.createTHead().insertRow().append(element("td"), ...(["steps", "work", "time"] as const).map((name) => Object.assign(element("th", "", t(name)), { scope: "col" })));
    const groups = [0, 1, 2].map((size) => {
      const body = table.createTBody(), title = Object.assign(element("th"), { colSpan: 4, scope: "rowgroup" });
      body.insertRow().append(title);
      return { size, title, lines: WAYS.map((way) => {
        const line = body.insertRow();
        line.append(Object.assign(element("th", "", t(way)), { scope: "row" }));
        return { way, cells: [line.insertCell(), line.insertCell(), line.insertCell()] };
      }) };
    });
    context.more.append(table, note);

    /** What is under way: in which race, and what stops it. */
    let now: { race: string; stop(): void } | null = null;
    function start(): void {
      if (now) return;
      const { grows, kind, rule, runs } = store.get(), race = nameOf(store.get()), draw = Math.max(0, ...here().map((run) => run.draw)) + 1, fresh: State["runs"] = [];
      now = {
        race,
        stop: inSlices((clock) => racing(clock, { grows, kind, rule } as Race, draw, (run) => fresh.push({ ...run, race, draw })), {
          each: ({ size, way }) => {
            const { busy } = store.get();
            if (busy?.size !== size || busy.way !== way) store.set({ busy: { race, draw, size, way } });
          },
          done() {
            now = null;
            store.set({ runs: [...store.get().runs, ...fresh], busy: null });
          },
        }),
      };
      store.set({ runs, still: false, busy: { race, draw, size: 0, way: "formula" } });
    }
    const one = createButton(context, t("one"), start), stop = createButton(context, t("stop"), () => store.set({ busy: null, still: true }));
    root.append(canvas, box("knobs race-choices", ...choices.map(({ element }) => element)), box("race-row", one, stop));
    signal.addEventListener("abort", () => now?.stop(), { once: true });
    return () => {
      const { busy, still, grows } = store.get(), race = nameOf(store.get());
      if (now && (!busy || now.race !== race)) {
        now.stop();
        now = null;
      }
      for (const choice of choices) choice.update();
      plot.redraw();
      const runs = here();
      for (const { size, title, lines } of groups) {
        const [n, d] = SIZES[grows as Race["grows"]][size];
        title.textContent = t("shape", { rows: big(n, locale), columns: big(d, locale) });
        for (const { way, cells } of lines) {
          const all = summary(runs, size, way);
          cells[0].textContent = !all ? "" : way === "formula" ? "–" : big(all.steps, locale);
          cells[1].textContent = all ? many(all.work, locale) : "";
          cells[2].textContent = all ? `${all.arrived ? "" : "✕ "}${timeOf(all.ms, locale)}` : "";
        }
      }
      const lost = WAYS.map((way) => summary(runs, 2, way)).find((all) => all && !all.arrived);
      note.textContent = !lost ? "" : lost.left < GONE / 2 ? t("note", { left: formatNumber(lost.left, locale) }) : t("gone");
      // The first draw of a race comes by itself. (After this change, not inside it.)
      if (!now && !still && (busy || !runs.length)) window.setTimeout(() => signal.aborted || start());
      one.setAttribute("aria-disabled", String(!!now));
      stop.setAttribute("aria-disabled", String(!now));
    };
  },
  say({ store, t, locale }) {
    const { runs, busy, grows } = store.get(), here = runs.filter(({ race }) => race === nameOf(store.get()));
    const named = (size: number) => t(grows === "rows" ? "sizerows" : "sizecolumns", { n: big(SIZES[grows as Race["grows"]][size][grows === "rows" ? 0 : 1], locale) });
    if (busy) return t("busy", { draw: busy.draw, size: named(busy.size), way: t(busy.way) });
    if (!here.length) return t("idle");
    const draws = here.length / (3 * WAYS.length), list = WAYS.map((way) => {
      const { arrived, ms } = summary(here, 2, way)!;
      return t(arrived ? "done" : "late", { way: way === "formula" ? t(way) : t(way).toLowerCase(), time: timeOf(ms, locale) });
    });
    return t(draws === 1 ? "draw" : "draws", { size: named(2), draws, list: list.join(", ") });
  },
  goals: {
    /** The four races on the columns, all run at least once. */
    four: ({ runs }) => ["loose", "alike"].every((kind) => ["rough", "exact"].every((rule) => runs.some(({ race }) => race === `columns ${kind} ${rule}`))),
  },
});
