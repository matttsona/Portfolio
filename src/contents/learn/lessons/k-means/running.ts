// A run on screen, one half of a round at a time: the field with the way of the centres, and the sentence of each step.
// Shared by the demos that differ only in the points and in where the centres start.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Point } from "./model";
import { createField, drawBorders, drawCentres, drawPoints, drawThreads, drawWay, type Field, type FieldOptions } from "./view";
import type { Round } from "./walk";

export const runWords = {
  it: {
    begin: "I centri sono alla partenza. Nessun punto ha ancora un gruppo.",
    assign: "Giro {round}: ogni punto va al centro più vicino. Punti che cambiano gruppo: {n}. Totale {total}.",
    move: "Giro {round}: ogni centro va alla media del suo gruppo. Totale {total}.",
    end: "Giro {round}: nessuno cambia gruppo, e l’algoritmo si ferma. Totale {total}.",
  },
  en: {
    begin: "The centres are at the start. No point has a group yet.",
    assign: "Round {round}: each point goes to the nearest centre. Points that change group: {n}. Total {total}.",
    move: "Round {round}: each centre goes to the mean of its group. Total {total}.",
    end: "Round {round}: nobody changes group, and the algorithm stops. Total {total}.",
  },
};
type Run<T extends object, K extends string> = DemoContext<T, Round, K | keyof (typeof runWords)["it"]>;

export function sayRound<T extends object, K extends string>({ stepper, t }: Run<T, K>): string {
  const { kind, round, changed, total } = stepper.current;
  return kind === "start" ? t("begin") : t(kind, { round, n: changed.length, total });
}
export interface RunOptions extends Pick<FieldOptions, "box" | "equal" | "labels" | "height"> {
  /** The points as they are drawn. */
  points(): readonly Point[];
  /** From the numbers the algorithm works on to the ones drawn, and back. */
  from?(p: Point): Point;
  to?(p: Point): Point;
  size?: number;
  threads?: boolean;
  /** Centres without their number, for many of them. */
  bare?: boolean;
  /** Drawn instead of the points in their groups. */
  marks?(field: Field): boolean;
}
export function createRun<T extends object, K extends string>(context: Run<T, K>, { points, from = (p) => p, to, size = 11, threads = false, bare = false, marks, ...field }: RunOptions): { field: Field; update(): void } {
  const { stepper } = context;
  let grown = 1, before = stepper.index;
  const at = (index: number) => stepper.at(index)!.centres.map(from);
  const made = createField(context as unknown as Parameters<typeof createField>[0], {
    ...field,
    paint(field) {
      const { groups } = stepper.current, now = stepper.index, last = at(now), old = now ? at(now - 1) : last;
      const centres = last.map((c, g) => ({ x: old[g].x + (c.x - old[g].x) * grown, y: old[g].y + (c.y - old[g].y) * grown }));
      if (stepper.current.kind !== "start") drawBorders(field, centres, { from, to });
      if (threads) drawThreads(field, points(), groups, centres);
      if (!marks?.(field)) drawPoints(field, points(), groups, size);
      drawWay(field, [...Array.from({ length: now }, (_, i) => at(i)), centres]);
      drawCentres(field, centres, { bare, size: bare ? 5 : 11 });
    },
  });
  return {
    field: made,
    update() {
      const came = stepper.index === before + 1 && stepper.current.kind === "move";
      before = stepper.index;
      if (!came) {
        grown = 1;
        return made.plot.redraw();
      }
      context.glide((progress) => {
        grown = progress;
        made.plot.redraw();
      });
    },
  };
}
