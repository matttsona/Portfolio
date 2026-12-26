// The timetable of a small school: ask for a day at home for a teacher, and see whether one can still be made.
import { defineDemo } from "@/scripts/learn/kit/demo";
import data from "../../data/orario.json";
import { type Answer, clash, gapsIn, insist, type Request, type School, timetable, weekOf } from "@/scripts/learn/kit/constraints/timetable";
import { big, element } from "../../view";

const SCHOOL: School = data, GROUPS = ["1A", "1B", "1C"];
/** So many attempts for a question: about a second at most, then it says that it does not know. */
const MOST = 10_000;
const keyOf = ({ subject, day }: Request) => `${subject}${day}`;
interface Found extends Answer {
  clash: Request[] | null;
}
const known = new Map<string, Found>();
/** (Asked by the drawing, by the sentence and by the goal: worked out once.) */
function answerTo(asked: readonly string[]): Found {
  const key = [...asked].sort().join();
  let found = known.get(key);
  if (!found) {
    const requests = [...asked].sort().map((name): Request => ({ subject: +name[0], day: +name[1] })), answer = insist(timetable(SCHOOL, requests), undefined, MOST);
    known.set(key, (found = { ...answer, clash: answer.over && !answer.solution ? clash(SCHOOL, requests, MOST) : null }));
  }
  return found;
}

export default defineDemo({
  /** Teacher and day of each request: "10" is maths on Monday. */
  initial: { asked: [] as string[] },
  text: {
    it: {
      table: "In alto le richieste degli insegnanti, sotto l’orario delle tre classi", clear: "Azzera", clearAll: "Togli tutte le richieste",
      days: "Lun Mar Mer Gio Ven", longDays: "lunedì martedì mercoledì giovedì venerdì", subjects: "Italiano Matematica Scienze Tecnologia Inglese", short: "Ita Mat Sci Tec Ing",
      off: "{subject}, a casa {day}", hour: "{group}, ora {n}", home: "casa",
      found: "Orario trovato, in {attempts} tentativi. Richieste: {n}. Ore buche degli insegnanti: {gaps}.", never: "Nessun orario possibile. Non possono stare insieme: {list}.",
      unsure: "Mi fermo dopo {attempts} tentativi: non so se un orario c’è.", one: "{subject} {day}", and: " e ",
    },
    en: {
      table: "The teachers’ requests at the top, the timetable of the three classes below", clear: "Clear", clearAll: "Clear all the requests",
      days: "Mon Tue Wed Thu Fri", longDays: "Monday Tuesday Wednesday Thursday Friday", subjects: "Italian Maths Science Technology English", short: "Ita Mat Sci Tec Eng",
      off: "{subject}, at home on {day}", hour: "{group}, hour {n}", home: "off",
      found: "Timetable found, in {attempts} attempts. Requests: {n}. Teachers’ gap hours: {gaps}.", never: "No timetable is possible. These cannot go together: {list}.",
      unsure: "I stop after {attempts} attempts: I do not know whether there is a timetable.", one: "{subject} on {day}", and: " and ",
    },
  },
  mount(root, context) {
    const { store, t, signal } = context;
    const days = t("days").split(" "), longDays = t("longDays").split(" "), subjects = t("subjects").split(" "), short = t("short").split(" ");
    const table = element("table", "plan"), head = table.createTHead().insertRow();
    table.setAttribute("aria-label", t("table"));
    const clear = Object.assign(element("button", "", t("clear")), { type: "button" });
    clear.setAttribute("aria-label", t("clearAll"));
    clear.addEventListener("click", () => store.set({ asked: [] }), { signal });
    head.insertCell().append(clear);
    head.append(...days.map((day) => Object.assign(element("th", "", day), { scope: "col" })));
    const asks = table.createTBody(), buttons: { el: HTMLButtonElement; key: string }[] = [];
    asks.className = "asked";
    subjects.forEach((subject, s) => {
      const line = asks.insertRow();
      line.append(Object.assign(element("th", "", subject), { scope: "row" }));
      days.forEach((_, d) => {
        const el = Object.assign(element("button"), { type: "button" }), key = keyOf({ subject: s, day: d });
        el.setAttribute("aria-label", t("off", { subject, day: longDays[d] }));
        el.addEventListener("click", () => {
          const { asked } = store.get();
          store.set({ asked: asked.includes(key) ? asked.filter((other) => other !== key) : [...asked, key] });
        }, { signal });
        line.insertCell().append(el);
        buttons.push({ el, key });
      });
    });
    const hours = GROUPS.map((group) => {
      const body = table.createTBody();
      return Array.from({ length: SCHOOL.hours }, (_, h) => {
        const line = body.insertRow();
        line.append(Object.assign(element("th", "", t("hour", { group, n: h + 1 })), { scope: "row" }));
        return days.map(() => line.insertCell());
      });
    });
    root.append(table);
    return () => {
      const { asked } = store.get(), { solution, clash: bad } = answerTo(asked), week = solution && weekOf(SCHOOL, solution), marked = bad?.map(keyOf) ?? [];
      for (const { el, key } of buttons) {
        el.setAttribute("aria-pressed", String(asked.includes(key)));
        el.toggleAttribute("data-bad", marked.includes(key));
        el.textContent = asked.includes(key) ? t("home") : "";
      }
      hours.forEach((lines, c) => lines.forEach((cells, h) => cells.forEach((cell, d) => (cell.textContent = week ? short[week[c][d][h]] : ""))));
      clear.setAttribute("aria-disabled", String(!asked.length));
    };
  },
  say({ store, t, locale }) {
    const { asked } = store.get(), { solution, attempts, clash: bad } = answerTo(asked);
    if (solution) return t("found", { attempts: big(attempts, locale), n: asked.length, gaps: gapsIn(SCHOOL, weekOf(SCHOOL, solution)) });
    if (!bad) return t("unsure", { attempts: big(attempts, locale) });
    const names = bad.map(({ subject, day }) => t("one", { subject: t("subjects").split(" ")[subject], day: t("longDays").split(" ")[day] }));
    return t("never", { list: names.length > 1 ? names.slice(0, -1).join(", ") + t("and") + names.at(-1) : names[0] });
  },
  goals: { clash: ({ asked }) => asked.length === 2 && asked[0][0] !== asked[1][0] && answerTo(asked).clash?.length === 2 },
});
