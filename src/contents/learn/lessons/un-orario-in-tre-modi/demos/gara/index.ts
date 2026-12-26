// The race: the same school for all three, the same time for each, one draw after another on the reader's own device.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { type SchoolName, SCHOOLS, searchBy, SMALL_REQUESTS, type Way, WAYS } from "../../samples";
import { big, createButton, element, type End, inSlices, row, timeOf } from "../../view";

const SIZES = ["small", "medium", "large"] as const;
/** ms of work each way may have for a draw. */
const MOST = 3000;
/** ms from one count on the page to the next. */
const PAUSE = 120;
/** The left end of the axis; under this width (px) there is no room for the work beside the name. */
const LEFT = -1.4, NARROW = 260;
interface Run {
  size: SchoolName;
  /** With the constraints that remember where they went wrong. */
  memory: string;
  way: Way;
  draw: number;
  end: End;
  work: number;
  ms: number;
}
interface State {
  size: string;
  memory: string;
  runs: Run[];
  /** Under way: which way, and how much it has done. */
  busy: { way: Way; draw: number; work: number } | null;
  /** The reader has said stop. */
  still: boolean;
}
const INITIAL: State = { size: "small", memory: "no", runs: [], busy: null, still: false };
/** The race on the page now, among those run so far. */
const isHere = ({ size, memory }: State) => (run: Run) => run.size === size && run.memory === memory;
const middle = (all: readonly number[]) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)];
/** The axis goes by powers of ten: a tenth of a thousandth of a second at the left end. */
const placeOn = (ms: number) => Math.log10(Math.max(0.1, ms));

export default defineDemo({
  initial: INITIAL,
  text: {
    it: {
      size: "Scuola", small: "Piccola", medium: "Media", large: "Grande", memory: "Vincoli", no: "Come prima", yes: "Con memoria", one: "Un altro", five: "Altri 5", stop: "Ferma",
      prolog: "Prolog", constraints: "Vincoli", genetic: "Genetico", across: "tempo su questo dispositivo",
      prologUnit: "{n} passi", constraintsUnit: "{n} tentativi", geneticUnit: "{n} prove", found: "{found} su {draws}", middle: "{found} su {draws}, a metà {work}",
      busy: "Sorteggio {draw}, {way}: {work}.", say: "Sorteggio {draw}. {list}.", done: "{way}: trovato, {work}", tired: "{way}: fermato dopo {time}, {work}", idle: "Fermo. Premi «Un altro» per ripartire.",
    },
    en: {
      size: "School", small: "Small", medium: "Medium", large: "Large", memory: "Constraints", no: "As before", yes: "With memory", one: "One more", five: "5 more", stop: "Stop",
      prolog: "Prolog", constraints: "Constraints", genetic: "Genetic", across: "time on this device",
      prologUnit: "{n} steps", constraintsUnit: "{n} attempts", geneticUnit: "{n} tries", found: "{found} of {draws}", middle: "{found} of {draws}, middle {work}",
      busy: "Draw {draw}, {way}: {work}.", say: "Draw {draw}. {list}.", done: "{way}: found, {work}", tired: "{way}: stopped after {time}, {work}", idle: "Stopped. Press “One more” to start again.",
    },
  },
  mount(root, context) {
    const { store, t, locale, signal } = context, canvas = element("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const unit = (way: Way, n: number) => t(`${way}Unit`, { n: big(n, locale) });
    const here = () => store.get().runs.filter(isHere(store.get()));
    const plot = createPlot(canvas, {
      x: { min: LEFT, max: 3.7, step: 0, label: t("across") }, y: { min: 0, max: 3, step: 0 }, height: () => 222, padding: { left: 4, right: 4, top: 4, bottom: 38 },
      paint(plot) {
        plot.axes();
        for (const at of [-1, 0, 1, 2, 3]) {
          plot.line([{ x: at, y: 0 }, { x: at, y: 3 }], { thin: true, dashed: true });
          plot.text(timeOf(10 ** at, locale).replace("< ", ""), { x: at, y: 0 }, { dy: 15 });
        }
        WAYS.forEach((way, i) => {
          const floor = 2 - i, runs = here().filter((run) => run.way === way), found = runs.filter(({ end }) => end === "found"), y = floor + 0.27;
          if (i) plot.line([{ x: LEFT, y: floor + 1 }, { x: 3.7, y: floor + 1 }], { thin: true });
          plot.points(runs.filter(({ end }) => end !== "found").map(({ ms }) => ({ x: placeOn(ms), y })), { shape: "cross", size: 9 });
          plot.points(found.map(({ ms }) => ({ x: placeOn(ms), y })), { shape: "ring", size: 10, packed: true });
          plot.text(t(way), { x: LEFT + 0.05, y: floor + 0.66 }, { align: "left" });
          const said = { found: found.length, draws: runs.length };
          if (runs.length) plot.text(found.length && canvas.clientWidth >= NARROW ? t("middle", { ...said, work: unit(way, middle(found.map(({ work }) => work))) }) : t("found", said), { x: 3.65, y: floor + 0.66 }, { align: "right" });
        });
      },
    }, context);
    const size = createChoice(context, "size", { label: t("size"), options: SIZES.map((value) => ({ value, text: t(value) })) });
    const memory = createChoice(context, "memory", { label: t("memory"), options: (["no", "yes"] as const).map((value) => ({ value, text: t(value) })) });

    /** What is under way: for which race, and what stops it. */
    let now: { size: string; memory: string; stop(): void } | null = null;
    /** `left`: draws still to do, this one too. */
    function go(way: Way, draw: number, left: number): void {
      const name = store.get().size as SchoolName, { memory } = store.get();
      let shown = 0;
      now = {
        size: name,
        memory,
        stop: inSlices(searchBy(way, SCHOOLS[name], name === "small" ? SMALL_REQUESTS : [], draw, memory === "yes"), {
          forMs: MOST,
          each({ work, ms }) {
            if (ms - shown < PAUSE) return;
            shown = ms;
            store.set({ busy: { way, draw, work } });
          },
          done({ end, work, ms }) {
            const next = WAYS[WAYS.indexOf(way) + 1], runs = [...store.get().runs, { size: name, memory, way, draw, end, work, ms }];
            now = null;
            if (next) go(next, draw, left);
            else if (left > 1) go(WAYS[0], draw + 1, left - 1);
            store.set({ runs, busy: now && { way: next ?? WAYS[0], draw: next ? draw : draw + 1, work: 0 } });
          },
        }),
      };
    }
    function start(draws: number): void {
      if (now) return;
      // (A draw that was stopped half way is done again.)
      const isOne = isHere(store.get()), last = here().at(-1), half = last && last.way !== WAYS.at(-1) ? last.draw : 0;
      const runs = store.get().runs.filter((run) => !isOne(run) || run.draw !== half), draw = half || (last?.draw ?? 0) + 1;
      go(WAYS[0], draw, draws);
      store.set({ runs, still: false, busy: { way: WAYS[0], draw, work: 0 } });
    }
    const one = createButton(context, t("one"), () => start(1)), five = createButton(context, t("five"), () => start(5));
    const stop = createButton(context, t("stop"), () => store.set({ busy: null, still: true }));
    root.append(canvas, row("week-choices", size.element, memory.element), row("week-row", one, five, stop));
    signal.addEventListener("abort", () => now?.stop(), { once: true });
    return () => {
      const { size: name, memory: recalls, busy, still } = store.get();
      if (now && (!busy || now.size !== name || now.memory !== recalls)) {
        now.stop();
        now = null;
      }
      size.update();
      memory.update();
      plot.redraw();
      // The first draw of a school comes by itself. (After this change, not inside it.)
      if (!now && !still && (busy || !here().length)) window.setTimeout(() => signal.aborted || start(1));
      for (const button of [one, five]) button.setAttribute("aria-disabled", String(!!now));
      stop.setAttribute("aria-disabled", String(!now));
    };
  },
  say({ store, t, locale }) {
    const { runs, busy } = store.get(), unit = (way: Way, n: number) => t(`${way}Unit`, { n: big(n, locale) }), here = runs.filter(isHere(store.get())), last = here.at(-1);
    if (busy) return t("busy", { draw: busy.draw, way: t(busy.way), work: unit(busy.way, busy.work) });
    if (!last || last.way !== WAYS.at(-1)) return t("idle");
    const list = here.slice(-WAYS.length).map(({ way, end, work, ms }) => t(end === "found" ? "done" : "tired", { way: t(way), work: unit(way, work), time: timeOf(ms, locale) }));
    return t("say", { draw: last.draw, list: list.join(". ") });
  },
  goals: { five: ({ runs }) => runs.some(({ size, way, draw }) => size === "medium" && way === "genetic" && draw >= 5) },
});
