// One request too many: four questions put to each of the three ways, which must say whether a timetable exists.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { byConstraints, byGenetic, byProlog, type CaseName, CASES, type Progress, SCHOOLS, type Way, WAYS } from "../../samples";
import { big, createButton, element, type End, inSlices, row } from "../../view";

const NAMES = Object.keys(CASES) as CaseName[];
/** How much each may do for one press: a second or two on a computer, more on a phone. */
const MORE: Record<Way, number> = { prolog: 100_000, constraints: 20_000, genetic: 20_000 };
const PAUSE = 120;
interface Tried {
  end: End | "busy";
  work: number;
  /** Clashes left to the best string. */
  best?: number;
  /** Which draw, for the genetic algorithm. */
  draw: number;
}
const keyOf = (name: CaseName, way: Way) => `${name} ${way}`;
const INITIAL: { tried: Record<string, Tried>; last: string } = { tried: {}, last: "" };

export default defineDemo({
  initial: INITIAL,
  text: {
    it: {
      table: "Che cosa risponde ciascun modo", question: "Stanno a casa", stop: "Ferma",
      small: "Scuola piccola: Ita e Mat lunedì", friday: "Media: Ita lunedì, Mat venerdì", monday: "Media: Ita e Mat lunedì", room: "Media: Sci e Tec lunedì e martedì",
      prolog: "Prolog", constraints: "Vincoli", genetic: "Genetico", ask: "prova", busy: "…", found: "c’è", none: "non c’è", tired: "non so",
      prologUnit: "{n} passi", constraintsUnit: "{n} tentativi", geneticUnit: "{n} prove",
      start: "Tocca una casella: quel modo si mette al lavoro su quella domanda.", working: "{way}, {work}…", sayFound: "{way}, {work}: ecco un orario, quindi esiste.", sayNone: "{way}, {work}: ha chiuso tutte le strade. Un orario non esiste.",
      sayTired: "{way}, {work}: fermato senza risposta. Tocca ancora per farlo continuare.", sayStuck: "{way}, sorteggio {draw}, {work}: alla stringa migliore restano scontri: {best}. Tocca ancora per un altro sorteggio.",
    },
    en: {
      table: "What each way answers", question: "At home", stop: "Stop",
      small: "Small school: Ita and Mat on Monday", friday: "Medium: Ita on Monday, Mat on Friday", monday: "Medium: Ita and Mat on Monday", room: "Medium: Sci and Tec on Monday and Tuesday",
      prolog: "Prolog", constraints: "Constraints", genetic: "Genetic", ask: "try", busy: "…", found: "exists", none: "none", tired: "unknown",
      prologUnit: "{n} steps", constraintsUnit: "{n} attempts", geneticUnit: "{n} tries",
      start: "Tap a box: that way sets to work on that question.", working: "{way}, {work}…", sayFound: "{way}, {work}: here is a timetable, so one exists.", sayNone: "{way}, {work}: it has closed every road. No timetable exists.",
      sayTired: "{way}, {work}: stopped with no answer. Tap again to let it go on.", sayStuck: "{way}, draw {draw}, {work}: clashes left in the best string: {best}. Tap again for another draw.",
    },
  },
  mount(root, context) {
    const { store, t, signal } = context, table = element("table", "answers"), head = table.createTHead().insertRow(), body = table.createTBody();
    table.setAttribute("aria-label", t("table"));
    head.append(...[t("question"), ...WAYS.map((way) => t(way))].map((text) => Object.assign(element("th", "", text), { scope: "col" })));
    /** The searches stopped without an answer: they go on from there. */
    const open = new Map<string, Generator<Progress>>();
    let now: { key: string; stop(): void } | null = null;
    const write = (key: string, tried: Tried) => store.set({ tried: { ...store.get().tried, [key]: tried }, last: key });
    const halt = () => {
      if (!now) return;
      now.stop();
      const { key } = now, tried = store.get().tried[key];
      now = null;
      if (tried) write(key, { ...tried, end: "tired" });
    };
    function ask(name: CaseName, way: Way): void {
      const key = keyOf(name, way), { school, requests } = CASES[name];
      halt();
      const before = store.get().tried[key];
      if (before && before.end !== "tired") return void store.set({ last: key });
      const isNew = way === "genetic" || !open.has(key), draw = (before?.draw ?? 0) + 1;
      const search = isNew ? (way === "prolog" ? byProlog(SCHOOLS[school], requests) : way === "constraints" ? byConstraints(SCHOOLS[school], requests) : byGenetic(SCHOOLS[school], requests, draw)) : open.get(key)!;
      const most = (way === "genetic" ? 0 : (before?.work ?? 0)) + MORE[way];
      let shown = 0;
      open.set(key, search);
      write(key, { end: "busy", work: way === "genetic" ? 0 : (before?.work ?? 0), draw });
      now = {
        key,
        stop: inSlices(search, {
          most,
          each({ work, ms, last }) {
            if (ms - shown < PAUSE) return;
            shown = ms;
            write(key, { end: "busy", work, best: last.best, draw });
          },
          done({ end, work, last }) {
            now = null;
            write(key, { end, work, best: last.best, draw });
          },
        }),
      };
    }
    const buttons = NAMES.flatMap((name) => {
      const line = body.insertRow();
      line.append(Object.assign(element("th", "", t(name)), { scope: "row" }));
      return WAYS.map((way) => {
        const button = Object.assign(element("button"), { type: "button" });
        button.addEventListener("click", () => ask(name, way), { signal });
        line.insertCell().append(button);
        return { button, key: keyOf(name, way), name: `${t(way)}, ${t(name)}` };
      });
    });
    const stop = createButton(context, t("stop"), halt);
    root.append(table, row("week-row", stop));
    signal.addEventListener("abort", halt, { once: true });
    return () => {
      const { tried } = store.get();
      // (After "reset".)
      if (now && !tried[now.key]) {
        now.stop();
        now = null;
      }
      if (!Object.keys(tried).length) open.clear();
      for (const { button, key, name } of buttons) {
        const end = tried[key]?.end;
        button.textContent = t(end ?? "ask");
        button.setAttribute("aria-label", `${name}: ${t(end ?? "ask")}`);
        if (end && end !== "busy") button.dataset.end = end;
        else delete button.dataset.end;
      }
      stop.setAttribute("aria-disabled", String(!now));
    };
  },
  say({ store, t, locale }) {
    const { tried, last } = store.get(), one = tried[last];
    if (!one) return t("start");
    const way = last.split(" ")[1] as Way, said = { way: t(way), work: t(`${way}Unit`, { n: big(one.work, locale) }), draw: one.draw, best: one.best ?? 0 };
    if (one.end === "busy") return t("working", said);
    return t(one.end === "found" ? "sayFound" : one.end === "none" ? "sayNone" : way === "genetic" && one.best ? "sayStuck" : "sayTired", said);
  },
  goals: { asked: ({ tried }) => (["friday", "monday"] as const).every((name) => (["constraints", "genetic"] as const).every((way) => (tried[keyOf(name, way)]?.end ?? "busy") !== "busy")) },
});
