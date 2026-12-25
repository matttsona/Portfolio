// The MYCIN trial as its judges saw it: ten sets of prescriptions with no names. The reader looks for the program's.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { LINES, type Measure, TRIAL } from "../../samples";
import { button, element } from "../../view";

const MOST: Record<Measure, number> = { liked: TRIAL.judgements, cases: TRIAL.cases, missed: TRIAL.cases };
const PROGRAM = LINES.findIndex(({ who }) => who === "mycin"), LETTERS = "ABCDEFGHIJ";
const open = (opened: string) => (opened ? opened.split(",").map(Number) : []);

export default defineDemo({
  initial: { measure: "liked", opened: "" },
  text: {
    it: {
      measure: "Che cosa si conta", liked: "Sì dei giudici", cases: "Casi vinti", missed: "Germi mancati", hidden: "chi è?", close: "Nascondi i nomi",
      mycin: "MYCIN, il programma", "faculty-1": "specialista 1", "faculty-2": "specialista 2", "faculty-3": "specialista 3", "faculty-4": "specialista 4", "faculty-5": "specialista 5",
      fellow: "infettivologo in formazione", actual: "la cura data davvero", resident: "medico in formazione", student: "studente",
      likedSay: "Giudizi «accettabile», su {all}: otto giudici per dieci casi.", casesSay: "Casi, su {all}, in cui almeno cinque giudici su otto hanno detto «accettabile».", missedSay: "Casi, su {all}, in cui la terapia lasciava fuori un germe curabile: qui meno è meglio.",
      start: " Quale riga è il programma? Toccala.", last: " La riga {letter} è {who}.", found: " Trovato dopo {n} tentativi.", once: " Trovato al primo tentativo.",
    },
    en: {
      measure: "What is counted", liked: "Judges’ approvals", cases: "Cases won", missed: "Germs missed", hidden: "who is it?", close: "Hide the names",
      mycin: "MYCIN, the program", "faculty-1": "specialist 1", "faculty-2": "specialist 2", "faculty-3": "specialist 3", "faculty-4": "specialist 4", "faculty-5": "specialist 5",
      fellow: "specialist in training", actual: "the treatment really given", resident: "doctor in training", student: "student",
      likedSay: "“Acceptable” verdicts, out of {all}: eight judges for ten cases.", casesSay: "Cases, out of {all}, in which at least five judges of eight said “acceptable”.", missedSay: "Cases, out of {all}, in which the treatment left out a germ that could be treated: here fewer is better.",
      start: " Which line is the program? Touch it.", last: " Line {letter} is {who}.", found: " Found after {n} tries.", once: " Found at the first try.",
    },
  },
  mount(root, context) {
    const { store, t, signal } = context;
    const measure = createChoice(context, "measure", { label: t("measure"), options: (["liked", "cases", "missed"] as const).map((value) => ({ value, text: t(value) })) });
    const table = element("div", "trial");
    const rows = LINES.map((_, i) => {
      const row = button("", () => {
        const now = open(store.get().opened);
        if (!now.includes(i)) store.set({ opened: [...now, i].join() });
      }, signal);
      const name = element("span", "name"), bar = element("span", "bar"), value = element("b");
      row.append(element("i", "", LETTERS[i]), name, bar, value);
      return { row, name, bar, value };
    });
    table.append(...rows.map(({ row }) => row));
    const close = button(t("close"), () => store.set({ opened: "" }), signal, "plain");
    root.append(measure.element, table, close);
    return () => {
      const { measure: key, opened } = store.get(), now = open(opened), what = key as Measure;
      measure.update();
      close.style.visibility = now.length ? "" : "hidden";
      rows.forEach(({ row, name, bar, value }, i) => {
        const line = LINES[i], known = now.includes(i);
        name.textContent = t(known ? (line.who as "mycin") : "hidden");
        value.textContent = String(line[what]);
        bar.style.setProperty("--share", `${(100 * line[what]) / MOST[what]}%`);
        row.toggleAttribute("data-open", known);
        row.toggleAttribute("data-program", known && i === PROGRAM);
      });
    };
  },
  say({ store, t }) {
    const { measure, opened } = store.get(), now = open(opened), last = now.at(-1);
    const what = t(`${measure as Measure}Say`, { all: MOST[measure as Measure] });
    if (last === undefined) return what + t("start");
    const tries = now.indexOf(PROGRAM) + 1;
    return what + t("last", { letter: LETTERS[last], who: t(LINES[last].who as "mycin") }) + (last !== PROGRAM ? "" : tries > 1 ? t("found", { n: tries }) : t("once"));
  },
  goals: { program: ({ opened }) => open(opened).includes(PROGRAM) },
});
