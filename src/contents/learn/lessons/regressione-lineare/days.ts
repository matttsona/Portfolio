// The days as the algorithm wants them: x, the mean temperature in °C; y, the bikes rented, in thousands. All of them
// without rain or snow. The hot ones are kept out of the learning until the lesson asks for them; of the others,
// every third day is kept aside to judge.
import file from "./data/bikes.json" with { type: "json" };

export interface Days {
  x: number[];
  y: number[];
}
/** From here up a day is hot, °C. */
export const HOT = 25;
const all = file.temperature.map((x, i) => ({ x, y: file.bikes[i] / 1000 }));
const group = (days: { x: number; y: number }[]): Days => ({ x: days.map(({ x }) => x), y: days.map(({ y }) => y) });

const cool = all.filter(({ x }) => x < HOT);
/** 134 days to learn from, and 66 to judge. */
export const seen = group(cool.filter((_, i) => i % 3 !== 2));
export const aside = group(cool.filter((_, i) => i % 3 === 2));
export const hot = group(all.filter(({ x }) => x >= HOT));
/** The day of heavy rain, in the rounded numbers of the six: 21 °C, 4 thousand bikes. */
export const WET = { x: Math.round(file.wet.temperature), y: Math.round(file.wet.bikes / 1000) };
