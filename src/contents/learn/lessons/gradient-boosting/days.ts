// The days as the algorithm wants them, and their three parts. The parts are by place in the calendar, decided before
// any model: of every five days, three to learn from, one to choose with, one for the final test.
import file from "./data/days.json" with { type: "json" };
import type { Day } from "./model.ts";

/** The columns, by their place in `x`. */
export const TEMPERATURE = 0, HUMIDITY = 1, SUN = 2, RAIN = 3, SNOW = 4, OFF = 5, NUMBER = 6;
export const COLUMNS = 7;

export const all: Day[] = file.rows.map((row) => ({ x: row.slice(1, 1 + COLUMNS) as number[], y: (row[8] as number) / 1000 }));
export interface Parts {
  training: Day[];
  validation: Day[];
  test: Day[];
}
export const parts: Parts = {
  training: all.filter((_, i) => ![2, 4].includes(i % 5)),
  validation: all.filter((_, i) => i % 5 === 2),
  test: all.filter((_, i) => i % 5 === 4),
};
/** Only the days without rain and snow, and of them only the temperature: what can be drawn. */
export const drawable = (days: readonly Day[]): Day[] => days.filter(({ x }) => !x[RAIN] && !x[SNOW]).map(({ x, y }) => ({ x: [x[TEMPERATURE]], y }));
export const dry = { training: drawable(parts.training), validation: drawable(parts.validation) };
