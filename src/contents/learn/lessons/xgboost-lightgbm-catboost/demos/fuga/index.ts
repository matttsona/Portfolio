// The leak in numbers: the lesson's program learns here, tree after tree, with the city written in one way or the other.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import type { Progress } from "../../grow";
import { LEAK, leaking } from "../../samples";
import { big, box, createCanvas, createTable, inSlices, tall } from "../../view";

interface State {
  how: string;
  names: string;
  /** Learning: which of the four, and how many trees it has. */
  busy: { key: string; trees: number } | null;
}
/** What each of the four has learned. (The two languages share it.) */
const learned = new Map<string, Progress[]>();
const FOUR = [["before", "real"], ["all", "real"], ["before", "dealt"], ["all", "dealt"]] as const;
const keyOf = ({ how, names }: Pick<State, "how" | "names">) => `${how} ${names}`;

export default defineDemo({
  initial: { how: "all", names: "real", busy: null } as State,
  text: {
    it: {
      how: "Righe usate", all: "Tutte", before: "Solo prima", names: "Città", real: "Vere", dealt: "Rimescolate", trees: "alberi", error: "errore ($)", seen: "case viste", fresh: "case nuove",
      busy: "Impara: {trees} alberi su {all}.", say: "Dopo {all} alberi l’errore è {seen} $ sulle case viste e {fresh} $ su quelle nuove.",
      table: "Le quattro prove", which: "Città e righe usate", one: "{names}, {how}",
    },
    en: {
      how: "Rows used", all: "All", before: "Only before", names: "Cities", real: "Real", dealt: "Shuffled", trees: "trees", error: "error ($)", seen: "flats seen", fresh: "new flats",
      busy: "Learning: {trees} trees out of {all}.", say: "After {all} trees the error is ${seen} on the flats it has seen and ${fresh} on the new ones.",
      table: "The four trials", which: "Cities and rows used", one: "{names}, {how}",
    },
  },
  mount(root, context) {
    const { store, t, locale, signal } = context, canvas = createCanvas();
    const plot = createPlot(canvas, {
      x: { min: 0, max: LEAK.trees, step: 50, label: t("trees") }, y: { min: 200, max: 700, step: 100, label: t("error") }, height: () => tall(context, 330, 180, 280),
      paint(plot) {
        const path = learned.get(keyOf(store.get())) ?? [];
        plot.axes();
        for (const [part, dashed] of [["seen", true], ["fresh", false]] as const) {
          plot.line(path.map((now) => ({ x: now.trees, y: now[part] })), { dashed });
          if (path.length > LEAK.trees) plot.text(t(part), { x: LEAK.trees, y: path.at(-1)![part] }, { align: "right", dy: part === "seen" ? 18 : -10 });
        }
      },
    }, context);
    const choices = [
      createChoice(context, "how", { label: t("how"), options: (["all", "before"] as const).map((value) => ({ value, text: t(value) })) }),
      createChoice(context, "names", { label: t("names"), options: (["real", "dealt"] as const).map((value) => ({ value, text: t(value) })) }),
    ];
    const table = createTable(t("table"), [t("which"), t("seen"), t("fresh")]);
    root.append(box("count-choices", ...choices.map(({ element }) => element)), canvas);
    context.more.append(table.element);
    let now: { key: string; stop(): void } | null = null;
    signal.addEventListener("abort", () => now?.stop(), { once: true });
    function start(): void {
      const { how, names } = store.get(), key = keyOf(store.get());
      if (now?.key === key || (learned.get(key)?.length ?? 0) > LEAK.trees) return;
      const path: Progress[] = [];
      learned.set(key, path);
      now = {
        key,
        stop: inSlices(leaking(how as "all" | "before", names === "dealt"), (made, done) => {
          path.push(...made);
          if (done) now = null;
          store.set({ busy: done ? null : { key, trees: path.length - 1 } });
        }),
      };
    }
    return () => {
      const { busy } = store.get(), key = keyOf(store.get());
      if (now && now.key !== key) {
        now.stop();
        now = null;
      }
      for (const choice of choices) choice.update();
      plot.redraw();
      table.update(FOUR.map(([how, names]) => {
        const path = learned.get(`${how} ${names}`), end = (path?.length ?? 0) > LEAK.trees ? path!.at(-1)! : null;
        return [t("one", { names: t(names), how: t(how).toLowerCase() }), end ? big(end.seen, locale) : "·", end ? big(end.fresh, locale) : "·"];
      }));
      // (After this change, not inside it.)
      if (!now && (busy || !learned.has(key) || learned.get(key)!.length <= LEAK.trees)) window.setTimeout(() => signal.aborted || start());
    };
  },
  say({ store, t, locale }) {
    const path = learned.get(keyOf(store.get())) ?? [], all = LEAK.trees;
    if (path.length <= all) return t("busy", { trees: Math.max(0, path.length - 1), all });
    return t("say", { all, seen: big(path.at(-1)!.seen, locale), fresh: big(path.at(-1)!.fresh, locale) });
  },
});
