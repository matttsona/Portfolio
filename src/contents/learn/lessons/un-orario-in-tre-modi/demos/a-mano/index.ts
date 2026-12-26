// The small school, filled in by hand: the page points at what clashes.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { type Fault, faultsIn, idsOf, SCHOOLS, SMALL_REQUESTS } from "../../samples";
import { capital, createButton, createWeek, element, groupName, placeOf, row, type SubjectId, WORDS } from "../../view";

const SCHOOL = SCHOOLS.small, IDS = idsOf("small") as SubjectId[], WEEK = SCHOOL.days * SCHOOL.hours, EMPTY: number[] = Array(SCHOOL.classes * WEEK).fill(-1);
/** How many hours of each subject a class has still to be given. */
const missing = (cells: readonly number[], group: number) => SCHOOL.subjects.map(({ hours }, s) => hours - cells.slice(group * WEEK, (group + 1) * WEEK).filter((subject) => subject === s).length);
const groupOf = (at: number) => Math.floor(at / WEEK);

export default defineDemo({
  initial: { cells: EMPTY, at: 0 },
  text: {
    it: {
      table: "L’orario delle due classi", subjects: "Materie", left: "{subject}, ne mancano {n}", erase: "Cancella", clear: "Azzera",
      chosen: "{group}, {day}, ora {hour}: scegli una materia.", filled: "{group}, {day}, ora {hour}: {subject}.", count: "Ore vuote: {empty}. Scontri: {n}.", done: "Orario completo, senza scontri.",
      day: "{subject} due volte {day} in {group}.", teacher: "Chi insegna {subject} è in due classi, {day}, ora {hour}.", room: "Due classi in laboratorio, {day}, ora {hour}.", home: "Chi insegna {subject} è a casa {day}.",
    },
    en: {
      table: "The timetable of the two classes", subjects: "Subjects", left: "{subject}, {n} still to place", erase: "Erase", clear: "Clear",
      chosen: "{group}, {day}, hour {hour}: choose a subject.", filled: "{group}, {day}, hour {hour}: {subject}.", count: "Empty hours: {empty}. Clashes: {n}.", done: "The timetable is full, with no clashes.",
      day: "{subject} twice on {day} in {group}.", teacher: "The {subject} teacher is in two classes, {day}, hour {hour}.", room: "Two classes in the laboratory, {day}, hour {hour}.", home: "The {subject} teacher is at home on {day}.",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context, words = WORDS[locale];
    const write = (subject: number) => store.set({ cells: store.get().cells.with(store.get().at, subject) });
    const week = createWeek(context, SCHOOL, t("table"), (at) => store.set({ at }));
    const keys = IDS.map((_, s) => createButton(context, "", () => write(s))), erase = createButton(context, t("erase"), () => write(-1)), clear = createButton(context, t("clear"), () => store.reset());
    const pad = row("week-keys", ...keys, erase, clear);
    pad.setAttribute("role", "group");
    pad.setAttribute("aria-label", t("subjects"));
    root.append(row("week-desk", week.element, pad));
    return () => {
      const { cells, at } = store.get(), bad = new Set(faultsIn(SCHOOL, cells, SMALL_REQUESTS).flatMap((fault) => fault.at)), left = missing(cells.with(at, -1), groupOf(at));
      week.update((i) => ({ text: cells[i] < 0 ? "" : words.short[IDS[cells[i]]], now: i === at, bad: bad.has(i) }));
      keys.forEach((key, s) => {
        key.replaceChildren(capital(words.subjects[IDS[s]]), element("small", "", String(left[s] - (cells[at] === s ? 1 : 0))));
        key.setAttribute("aria-label", t("left", { subject: words.subjects[IDS[s]], n: left[s] - (cells[at] === s ? 1 : 0) }));
        key.setAttribute("aria-disabled", String(!left[s] || cells[at] === s));
      });
      erase.setAttribute("aria-disabled", String(cells[at] < 0));
      clear.setAttribute("aria-disabled", String(cells.every((subject) => subject < 0)));
    };
  },
  say({ store, t, locale }) {
    const { cells, at } = store.get(), words = WORDS[locale], faults = faultsIn(SCHOOL, cells, SMALL_REQUESTS), empty = cells.filter((subject) => subject < 0).length;
    if (!empty && !faults.length) return t("done");
    const { group, day, hour } = placeOf(SCHOOL, at), place = { group, day: words.days[day], hour };
    const about = ({ kind, at: [i] }: Fault) => {
      const where = placeOf(SCHOOL, i), subject = words.subjects[IDS[cells[i]]];
      return t(kind, { group: groupName(groupOf(i)), day: words.days[where.day], hour: where.hour, subject: kind === "day" ? capital(subject) : subject });
    };
    // (Of several clashes, one the chosen hour is part of.)
    const fault = faults.find((one) => one.at.includes(at)) ?? faults[0];
    return [cells[at] < 0 ? t("chosen", place) : t("filled", { ...place, subject: words.subjects[IDS[cells[at]]] }), t("count", { empty, n: faults.length }), ...(fault ? [about(fault)] : [])].join(" ");
  },
  goals: { solved: ({ cells }) => !cells.includes(-1) && !faultsIn(SCHOOL, cells, SMALL_REQUESTS).length },
});
