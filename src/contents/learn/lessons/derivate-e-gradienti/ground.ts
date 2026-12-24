// The lesson's ground: a trail 6 km long and three pieces of land, all invented; and the temperature, which falls by
// 6.5 °C every 1000 m (the standard atmosphere). Pure (tests/unit/lesson-derivate.test.ts).
import { altitude, slopeAt } from "./model.ts";

export const LONG = 6;
/** Metres every km, as a percentage: 100 m every km are 10 in 100. */
export const percent = (metresPerKm: number) => metresPerKm / 10;

/** Height in metres, x km to the east and y km to the north of the middle. */
export const LANDS = {
  peak: (x: number, y: number) => 1400 - 10 * x ** 2 - 30 * y ** 2,
  bowl: (x: number, y: number) => 1000 + 10 * x ** 2 + 30 * y ** 2,
  saddle: (x: number, y: number) => 1200 + 10 * x ** 2 - 30 * y ** 2,
};
export type Land = keyof typeof LANDS;

/** The points as high as `height`, as curves: closed ones around a peak or a bowl, two open ones on a saddle. */
export function level(land: Land, height: number): number[][][] {
  const q = land === "peak" ? (1400 - height) / 10 : land === "bowl" ? (height - 1000) / 10 : (height - 1200) / 10;
  if (land !== "saddle") {
    if (q <= 0) return [];
    return [Array.from({ length: 361 }, (_, i) => [Math.sqrt(q) * Math.cos((i * Math.PI) / 180), Math.sqrt(q / 3) * Math.sin((i * Math.PI) / 180)])];
  }
  const along = Array.from({ length: 401 }, (_, i) => (i - 200) / 20);
  if (q === 0) return [1, -1].map((side) => along.map((x) => [x, (side * x) / Math.sqrt(3)]));
  return [1, -1].map((side) => along.map((t) => (q > 0 ? [side * Math.sqrt(q + 3 * t * t), t] : [t, side * Math.sqrt((t * t - q) / 3)])));
}

/** Where the directions are tried: 3 km east of the peak and 1 km north. */
export const HERE = [3, 1] as const;
/** Metres every km, walking towards `angle` (0 east, 90 north), where the two slopes are these. */
export const towards = ({ east, north }: { east: number; north: number }, angle: number) => east * Math.cos((angle * Math.PI) / 180) + north * Math.sin((angle * Math.PI) / 180);

/** °C for every metre up. */
export const PER_METRE = -0.0065;
export const temperature = (x: number) => 15 + PER_METRE * (altitude(x) - 1000);
/** °C for every km along the trail: the two rates, multiplied. */
export const warming = (x: number) => slopeAt(x) * PER_METRE;
