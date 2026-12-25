// The counts of the lesson "Problemi con vincoli" that take too long for a unit test. Run it after a change of samples.ts
// or of the solver and the timetable in the kit: node tests/unit/counts-problemi-con-vincoli.ts (about a minute). It writes the JSON beside it.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import school from "../../src/contents/learn/lessons/problemi-con-vincoli/data/orario.json" with { type: "json" };
import { run } from "../../src/contents/learn/lessons/problemi-con-vincoli/model.ts";
import { randomMaps, STRATEGIES } from "../../src/contents/learn/lessons/problemi-con-vincoli/samples.ts";
import { insist, timetable } from "../../src/scripts/learn/kit/constraints/timetable.ts";

/** Teacher and day of each request, as the demo writes them: "10" is maths on Monday. */
const all = Array.from({ length: 25 }, (_, i) => `${Math.floor(i / 5)}${i % 5}`);
const setsOf = (n: number, from = 0): string[][] => (n === 0 ? [[]] : all.slice(from).flatMap((name, i) => setsOf(n - 1, from + i + 1).map((rest) => [name, ...rest])));
const requests = [0, 1, 2, 3, 4].map((n) => {
  const sets = setsOf(n), unknown: string[] = [];
  let impossible = 0;
  for (const names of sets) {
    const { solution, over } = insist(timetable(school, names.map((name) => ({ subject: +name[0], day: +name[1] }))));
    if (!over) unknown.push(names.join(" "));
    else if (!solution) impossible++;
  }
  return { requests: n, sets: sets.length, impossible, unknown };
});
const { attempts, over } = run(timetable(school), STRATEGIES[0], 2_000_000);
const random = { first20: randomMaps(100, 4.4, 20), all: randomMaps(100, 4.4) };
writeFileSync(resolve(import.meta.dirname, "counts-problemi-con-vincoli.json"), `${JSON.stringify({ requests, inOrder: { attempts, over }, random }, null, 1)}\n`);
