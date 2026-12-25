// The three ways on the small school, a step at a time: a lesson placed, an attempt, a generation.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { faultsIn, idsOf, SCHOOLS, SMALL_REQUESTS, type Way, walk, WAYS } from "../../samples";
import { createWeek, placeOf, row, type SubjectId, WORDS } from "../../view";

const SCHOOL = SCHOOLS.small, IDS = idsOf("small") as SubjectId[], HOURS = 12;
const full = (genes: readonly number[]) => genes.filter((subject) => subject >= 0).length;

export default defineDemo({
  initial: { way: "prolog", seed: 3 },
  text: {
    it: {
      table: "L’orario delle due classi", way: "Modo", prolog: "Prolog", constraints: "Vincoli", genetic: "Genetico", seed: "Sorteggio",
      start: "L’orario è vuoto. Vai avanti un passo alla volta.",
      puts: "Prolog mette {subject} di {group} a {day}, ora {hour}.", back: "Il posto di prima non andava: ne prova un altro.", steps: "Passi: {work}.",
      hour: "Prova {subject} in {group}, {day}, ora {hour}.", days: "Sceglie i giorni di {subject} in {group}.", fills: "Le ore già decise sono {n} su 12.", shut: "Il valore provato lascia una casella senza niente: strada chiusa.", attempts: "Tentativi: {work}.",
      generation: "Generazione {n}. La stringa migliore ha ancora scontri: {best}.", clean: "Generazione {n}. La stringa migliore non ha scontri.", tries: "Prove: {work}.", found: "Orario trovato.",
    },
    en: {
      table: "The timetable of the two classes", way: "Way", prolog: "Prolog", constraints: "Constraints", genetic: "Genetic", seed: "Draw",
      start: "The timetable is empty. Go forward a step at a time.",
      puts: "Prolog puts {subject} in {group} on {day}, hour {hour}.", back: "The place before did not work: it tries another.", steps: "Steps: {work}.",
      hour: "It tries {subject} in {group}, {day}, hour {hour}.", days: "It chooses the days of {subject} in {group}.", fills: "The hours settled are {n} out of 12.", shut: "The value tried leaves a box with nothing: dead end.", attempts: "Attempts: {work}.",
      generation: "Generation {n}. The best string still has clashes: {best}.", clean: "Generation {n}. The best string has no clashes.", tries: "Tries: {work}.", found: "Timetable found.",
    },
  },
  steps: { run: ({ way, seed }) => walk(way as Way, seed), interval: 700 },
  mount(root, context) {
    const { stepper, t, locale } = context, words = WORDS[locale], week = createWeek(context, SCHOOL, t("table"));
    const way = createChoice(context, "way", { label: t("way"), options: WAYS.map((value) => ({ value, text: t(value) })) }), seed = createSlider(context, "seed", { label: t("seed"), min: 1, max: 20 });
    root.append(row("week-desk", week.element, row("week-side", way.element, seed.element)));
    return () => {
      const { genes, tried } = stepper.current, bad = new Set(faultsIn(SCHOOL, genes, SMALL_REQUESTS).flatMap(({ at }) => at));
      way.update();
      seed.update();
      week.update((at) => ({ text: genes[at] < 0 ? "" : words.short[IDS[genes[at]]], now: at === tried, bad: bad.has(at) }));
    };
  },
  say({ store, stepper, t, locale }) {
    const { work, genes, tried, shut, best, end } = stepper.current, words = WORDS[locale], way = store.get().way as Way;
    if (!stepper.index) return t("start");
    const last = end === "found" ? [t("found")] : [];
    if (way === "genetic") return [t(best ? "generation" : "clean", { n: stepper.index - 1, best: best ?? 0 }), t("tries", { work }), ...last].join(" ");
    const place = placeOf(SCHOOL, tried ?? 0), where = { group: place.group, day: words.days[place.day], hour: place.hour };
    if (way === "prolog") {
      if (end) return [t("found"), t("steps", { work })].join(" ");
      const before = stepper.at(stepper.index - 1);
      return [...(before && full(before.genes) >= full(genes) ? [t("back")] : []), t("puts", { ...where, subject: words.subjects[IDS[genes[tried!]]] }), t("steps", { work })].join(" ");
    }
    if (end) return [t("found"), t("attempts", { work })].join(" ");
    const isDays = tried! >= HOURS, days = tried! - HOURS;
    if (shut) return [t("shut"), t("attempts", { work })].join(" ");
    const what = isDays ? t("days", { subject: words.subjects[IDS[days % IDS.length]], group: `1${"AB"[Math.floor(days / IDS.length)]}` }) : t("hour", { ...where, subject: words.subjects[IDS[genes[tried!]]] });
    return [what, t("fills", { n: full(genes) }), t("attempts", { work })].join(" ");
  },
});
