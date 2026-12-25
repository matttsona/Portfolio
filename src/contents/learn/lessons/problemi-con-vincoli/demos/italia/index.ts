// The regions of Italy with a pattern each instead of a colour: by hand, or by the solver of the lesson.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { run } from "../../model";
import { colouring, ITALY } from "../../samples";
import { addPatterns, createButton, drawn, element } from "../../view";

const REGIONS = ITALY.regions.length;
const ENGLISH = ["Piedmont", "Aosta Valley", "Lombardy", "Trentino-Alto Adige", "Veneto", "Friuli-Venezia Giulia", "Liguria", "Emilia-Romagna", "Tuscany", "Umbria", "Marche", "Lazio", "Abruzzo", "Molise", "Campania", "Apulia", "Basilicata", "Calabria", "Sicily", "Sardinia"];
const NOTHING: number[] = Array(REGIONS).fill(0);
interface State {
  colours: string;
  /** The pattern in hand. */
  paint: string;
  /** The pattern of each region, 0 for none. */
  fills: number[];
  at: number;
  /** The attempts of the machine, if it is the one that has coloured; 0 is "by hand". */
  attempts: number;
  /** The machine has coloured something since the last "Clear": the exercise is not the reader's own work. */
  helped: boolean;
}
const clashes = (fills: readonly number[]) => ITALY.borders.filter(([a, b]) => fills[a] > 0 && fills[a] === fills[b]);

export default defineDemo({
  initial: { colours: "4", paint: "1", fills: NOTHING, at: 0, attempts: 0, helped: false } as State,
  text: {
    it: {
      map: "Le venti regioni d’Italia", many: "Quanti retini", paint: "Retino", pattern: "Retino {n}", region: "Regione", fill: "Colora", clear: "Cancella", machine: "Fai tu",
      start: "Scegli un retino, poi tocca una regione. Regioni ancora vuote: {left}.",
      fine: "{name}: retino {n}. Regioni ancora vuote: {left}. Nessun confine in conflitto.", bad: "{name}: retino {n}. Regioni ancora vuote: {left}. Confini in conflitto: {k}, per esempio {a} e {b}.",
      erased: "{name}: di nuovo vuota. Regioni ancora vuote: {left}. Confini in conflitto: {k}.",
      done: "Tutte e 20 le regioni, {used} retini, nessun confine in conflitto.", found: "La macchina ha finito con {n} retini, in {attempts} tentativi.", never: "Con 3 retini è impossibile: la macchina ha chiuso tutte le strade in {attempts} tentativi.",
    },
    en: {
      map: "The twenty regions of Italy", many: "How many patterns", paint: "Pattern", pattern: "Pattern {n}", region: "Region", fill: "Colour", clear: "Clear", machine: "You do it",
      start: "Choose a pattern, then tap a region. Regions still empty: {left}.",
      fine: "{name}: pattern {n}. Regions still empty: {left}. No border in conflict.", bad: "{name}: pattern {n}. Regions still empty: {left}. Borders in conflict: {k}, for example {a} and {b}.",
      erased: "{name}: empty again. Regions still empty: {left}. Borders in conflict: {k}.",
      done: "All 20 regions, {used} patterns, no border in conflict.", found: "The machine has finished with {n} patterns, in {attempts} attempts.", never: "With 3 patterns it is impossible: the machine has closed every road in {attempts} attempts.",
    },
  },
  mount(root, context) {
    const { store, t, locale, signal } = context, names = namesIn(locale), id = `region-${locale}-`;
    const press = (at: number) => {
      const { fills, paint } = store.get();
      store.set({ at, fills: fills.with(at, fills[at] === +paint ? 0 : +paint), attempts: 0 });
    };
    const picture = element("div", "map-picture"), side = element("div", "map-side"), desk = element("div", "map-desk"), row = element("div", "box-row map-row");
    const svg = drawn("svg", { viewBox: `0 0 ${ITALY.width} ${ITALY.height}`, role: "img", "aria-label": t("map") }, picture);
    addPatterns(svg, id);
    const shapes = ITALY.regions.map(({ path }, at) => {
      const shape = drawn("path", { d: path, class: "map-region" }, svg);
      shape.addEventListener("click", () => press(at), { signal });
      return shape;
    });
    const many = createChoice(context, "colours", { label: t("many"), options: [{ value: "3", text: "3" }, { value: "4", text: "4" }] });
    const paint = createChoice(context, "paint", { label: t("paint"), options: ["1", "2", "3", "4"].map((value) => ({ value, text: value })) });
    paint.element.classList.add("map-paints");
    const paints = [...paint.element.querySelectorAll("label")];
    paints.forEach((label, i) => {
      const swatch = drawn("svg", { viewBox: "0 0 26 26", role: "img", "aria-label": t("pattern", { n: i + 1 }) });
      drawn("rect", { width: 26, height: 26, fill: `url(#${id}${i + 1})` }, swatch);
      label.querySelector("span")!.replaceChildren(swatch);
    });
    const regions = element("select");
    regions.setAttribute("aria-label", t("region"));
    names.forEach((name, at) => regions.append(new Option(name, String(at))));
    regions.addEventListener("change", () => store.set({ at: +regions.value }), { signal });
    row.append(regions, createButton(context, t("fill"), () => press(store.get().at)));
    const acts = element("div", "box-row");
    acts.append(
      createButton(context, t("machine"), () => {
        const { solution, attempts } = run(colouring(+store.get().colours));
        store.set({ fills: solution ?? NOTHING, attempts, helped: solution !== null });
      }),
      createButton(context, t("clear"), () => store.set({ fills: NOTHING, attempts: 0, helped: false })),
    );
    side.append(many.element, paint.element, acts);
    desk.append(picture, side);
    root.append(desk, row);
    let last = store.get().colours;
    return () => {
      const { colours, fills, at, paint: hand } = store.get();
      if (colours !== last) {
        last = colours;
        // (What was there may use the fourth, or be the machine's answer to the other question.)
        return void store.set({ fills: fills.map((n) => (n > +colours ? 0 : n)), paint: +hand > +colours ? "1" : hand, attempts: 0 });
      }
      many.update();
      paint.update();
      paints[3].toggleAttribute("data-off", colours === "3");
      regions.value = String(at);
      const bad = clashes(fills).flat();
      shapes.forEach((shape, i) => {
        shape.setAttribute("fill", fills[i] ? `url(#${id}${fills[i]})` : "var(--background)");
        shape.toggleAttribute("data-now", i === at);
        shape.toggleAttribute("data-bad", bad.includes(i));
      });
    };
  },
  say({ store, t, locale }) {
    const { colours, fills, at, attempts } = store.get(), names = namesIn(locale), left = fills.filter((n) => !n).length, bad = clashes(fills);
    if (attempts) return left ? t("never", { attempts }) : t("found", { n: new Set(fills).size, attempts });
    if (left === REGIONS) return t("start", { left });
    if (!left && !bad.length) return t("done", { used: new Set(fills).size });
    const here = { name: names[at], n: fills[at], left, k: bad.length };
    if (!fills[at]) return t("erased", here);
    return bad.length ? t("bad", { ...here, a: names[bad[0][0]], b: names[bad[0][1]] }) : t("fine", here);
  },
  goals: { four: ({ fills, helped }) => !helped && !fills.includes(0) && !clashes(fills).length },
});

function namesIn(locale: string): string[] {
  return locale === "en" ? ENGLISH : ITALY.regions.map(({ name }) => name.replace("'", "’"));
}
