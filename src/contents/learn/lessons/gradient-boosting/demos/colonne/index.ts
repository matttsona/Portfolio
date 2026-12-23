// All the columns: the reader chooses the depth and the share, and the trees stop by themselves when the validation
// error has not gone down for a while. The results tried are kept in a table.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { parts } from "../../days";
import { learn, type Progress } from "../../model";
import { DEPTHS, MOST, PATIENCE, SHARES } from "../../rivals";
import { createErrors, createTable, element, fixed, isWide, keyOf, mark, room, until, words } from "../../view";

interface State {
  depth: string;
  share: string;
}
const { training, validation } = parts;
const run = ({ depth, share }: Readonly<State>) => learn(training, validation, MOST, Number(share), Number(depth), PATIENCE);
/** What the runs seen to the end have found, for as long as the page is open: "depth share". */
const found = new Map<string, Progress>();
const nameOf = ({ depth, share }: Readonly<State>) => `${depth} ${share}`;
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { depth: "1", share: "0.3" } as State,
  text: {
    it: {
      ...words.it, table: "Le prove fatte: RMSE in validazione più basso", rows: "domande",
      say: "Alberi: {m}. RMSE in validazione {error}. Il più basso finora è {best}, con {kept} alberi. {stop}", stop: "Da 50 alberi non scende più: ci si ferma, e se ne tengono {kept}.", going: "Alberi senza miglioramento: {wait} su 50.", end: "Finiti i 500 alberi permessi.",
    },
    en: {
      ...words.en, table: "The runs tried: lowest RMSE in validation", rows: "questions",
      say: "Trees: {m}. RMSE in validation {error}. The lowest so far is {best}, with {kept} trees. {stop}", stop: "It has not gone down for 50 trees: we stop, and keep {kept}.", going: "Trees without improvement: {wait} out of 50.", end: "The 500 trees allowed are over.",
    },
  },
  steps: { run, interval: 60 },
  mount(root, context) {
    const { store, stepper, t, number, locale } = context;
    if (!opened.has(stepper)) {
      opened.add(stepper);
      stepper.seek(Infinity);
    }
    const errors = createErrors(context, {
      trees: () => Math.max(100, stepper.total ?? stepper.index), height: () => room(context, isWide() ? 300 : 385, 1, 150), y: { min: 0, max: 10, step: 2 },
      lines() {
        const all = until(stepper);
        return [{ points: all.map(({ m, seen }) => ({ x: m, y: seen })), dashed: true }, { points: all.map(({ m, error }) => ({ x: m, y: error })) }];
      },
      best: () => ({ x: stepper.current.kept, y: stepper.current.best }),
    });
    const options = (values: number[]) => values.map((value) => ({ value: String(value), text: number(value) }));
    const depth = createChoice(context, "depth", { label: t("depth"), options: options(DEPTHS) }), share = createChoice(context, "share", { label: t("share"), options: options(SHARES) });
    const table = createTable([{ text: t("rows") }, ...SHARES.map((share) => ({ text: `${t("share")} ${number(share)}` }))], t("table"));
    root.append(keyOf([mark("dashes"), t("seen")], [mark("line"), t("fresh")]), errors.canvas, element("div", "choices", depth.element, share.element));
    context.more.append(element("p", "", t("table")), table.element);
    return () => {
      const state = store.get();
      depth.update();
      share.update();
      if (stepper.done && !stepper.seeking) found.set(nameOf(state), stepper.current);
      table.update(DEPTHS.map((depth) => [String(depth), ...SHARES.map((share) => {
        const result = found.get(nameOf({ depth: String(depth), share: String(share) }));
        return result ? fixed(result.best, locale) : "·";
      })]), undefined, (row, column) => String(DEPTHS[row]) === state.depth && String(SHARES[column - 1]) === state.share);
      errors.plot.redraw();
    };
  },
  say({ stepper, t, locale }) {
    const { m, error, best, kept } = stepper.current, wait = m - kept;
    return t("say", { m, error: fixed(error, locale), best: fixed(best, locale), kept, stop: wait >= PATIENCE ? t("stop", { kept }) : m >= MOST ? t("end") : t("going", { wait }) });
  },
  goals: {
    low(state) {
      let last: Progress | undefined;
      for (last of run(state));
      return last!.best < 2.15;
    },
  },
});
