// The timetable is there, and one teacher now needs a day at home: how many hours change for everybody.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import type { Request } from "@/scripts/learn/kit/constraints/timetable";
import file from "../../data/minimi.json";
import { changedFrom, faultsIn, idsOf, OLD, type Repair, repairing, SCHOOLS } from "../../samples";
import { addRequests, createWeek, follow, inSlices, row, type SubjectId, WORDS } from "../../view";

const SCHOOL = SCHOOLS.medium, IDS = idsOf("medium") as SubjectId[], WAYS = ["again", "mended", "evolved"] as const;
/** The tries of the way that never knows whether it could do better. */
const MOST = 20_000;
interface State {
  subject: number;
  day: number;
  how: string;
  seed: number;
  result: { key: string; genes: number[]; gaveUp?: boolean } | null;
}
const INITIAL: State = { subject: 1, day: 3, how: "again", seed: 1, result: null };
/** (Only evolution depends on the draw.) */
const keyOf = ({ subject, day, how, seed }: State) => `${subject} ${day} ${how} ${how === "evolved" ? seed : ""}`;

export default defineDemo({
  initial: INITIAL,
  text: {
    it: {
      table: "In alto chi resta a casa, sotto l’orario delle tre classi", off: "{subject}, a casa {day}", home: "casa", how: "Come rifarlo", again: "Da capo", mended: "Prima il vecchio", evolved: "Evolvi", seed: "Sorteggio", wait: "Sto cercando.",
      say: "Ore cambiate: {n} su 45. Il minimo possibile è {least}.", gaveUp: "Dopo 1000 tentativi ha rinunciato al vecchio orario.", bad: "Scontri rimasti: {clashes}. Non si può usare. Uno giusto esiste, e cambia {least} ore.",
    },
    en: {
      table: "At the top who stays at home, the timetable of the three classes below", off: "{subject}, off on {day}", home: "off", how: "How to redo it", again: "From scratch", mended: "Old first", evolved: "Evolve", seed: "Draw", wait: "Searching.",
      say: "Hours changed: {n} out of 45. The least possible is {least}.", gaveUp: "After 1,000 attempts it gave up the old timetable.", bad: "Clashes left: {clashes}. It cannot be used. A correct one exists, and changes {least} hours.",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context, words = WORDS[locale], week = createWeek(context, SCHOOL, t("table"));
    const asks = addRequests(context, week, IDS, ({ subject, day }) => t("off", { subject: words.subjects[IDS[subject]], day: words.days[day] }), (request: Request) => store.set({ ...request }));
    const how = createChoice(context, "how", { label: t("how"), options: WAYS.map((value) => ({ value, text: t(value) })) }), seed = createSlider(context, "seed", { label: t("seed"), min: 1, max: 20 });
    root.append(row("week-desk", week.element, row("week-side", how.element, seed.element)));
    how.element.classList.add("repair-choice");
    seed.element.classList.add("repair-draw");
    const search = follow(context, {
      key: () => keyOf(store.get()),
      known: () => store.get().result?.key,
      begin() {
        const now = store.get(), key = keyOf(now);
        return inSlices(repairing(now.how as Repair, { subject: now.subject, day: now.day }, now.seed), { most: MOST, done: ({ last }) => store.set({ result: { key, genes: last.genes, gaveUp: last.gaveUp } }) });
      },
    });
    return () => {
      const { subject, day, how: way, result } = store.get(), genes = result?.genes ?? OLD, fresh = new Set(changedFrom(genes)), bad = new Set(faultsIn(SCHOOL, genes, result ? [{ subject, day }] : []).flatMap(({ at }) => at));
      how.update();
      seed.update();
      seed.element.toggleAttribute("data-off", way !== "evolved");
      asks((request) => request.subject === subject && request.day === day, t("home"));
      week.update((at) => ({ text: words.short[IDS[genes[at]]], fresh: fresh.has(at), bad: bad.has(at) }));
      search();
    };
  },
  say({ store, t }) {
    const state = store.get(), { subject, day, result } = state;
    if (result?.key !== keyOf(state)) return t("wait");
    const clashes = faultsIn(SCHOOL, result.genes, [{ subject, day }]).length;
    // (The least is never 0 or 1 where clashes are left: with 0 the old timetable will do, and no request here has 1.)
    const least = file.least[subject][day], said = clashes ? t("bad", { clashes, least }) : t("say", { n: changedFrom(result.genes).length, least });
    return result.gaveUp ? `${t("gaveUp")} ${said}` : said;
  },
  goals: { still: (state) => state.result?.key === keyOf(state) && !changedFrom(state.result.genes).length },
});
