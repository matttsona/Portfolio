// The penguins as the algorithm wants them: x, the flipper lengths in mm; y, the species (0 Adélie, 1 Gentoo).
import file from "./data/penguins.json" with { type: "json" };

export interface Penguins {
  x: number[];
  y: number[];
}
export type Year = keyof typeof file.lengths;
export const YEARS = Object.keys(file.lengths) as Year[];
/** Kept aside: the last year of the study, because new data come after the old. */
export const ASIDE: Year = "2009";

/** The penguins of these years, one of each species in turn: the file has one species after the other. */
export function penguinsOf(years: readonly Year[]): Penguins {
  const x: number[] = [], y: number[] = [];
  for (const year of years) {
    const { Adelie, Gentoo } = file.lengths[year];
    for (let i = 0; i < Math.max(Adelie.length, Gentoo.length); i++) {
      if (i < Adelie.length) x.push(Adelie[i]), y.push(0);
      if (i < Gentoo.length) x.push(Gentoo[i]), y.push(1);
    }
  }
  return { x, y };
}
export const allBut = (year: Year): Penguins => penguinsOf(YEARS.filter((other) => other !== year));
