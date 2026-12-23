// The people as the algorithm wants them: x, their AST in U/L; y, the label (1 a hepatitis C patient, 0 a blood donor).
// Half of each group to learn from and half kept aside, drawn once with a fixed seed: the same for every reader.
import file from "./data/hcv.json" with { type: "json" };

export interface People {
  x: number[];
  y: number[];
}
export const SEED = 1;

/** Random numbers from 0 to 1, always the same for the same seed (mulberry32). */
function generator(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Fisher and Yates. */
function shuffled(list: readonly number[], random: () => number): number[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const random = generator(SEED);
const donors = shuffled(file.donors, random), patients = shuffled(file.patients, random);
const group = (donors: number[], patients: number[]): People => ({ x: [...donors, ...patients], y: [...donors.map(() => 0), ...patients.map(() => 1)] });
const half = { donors: Math.ceil(donors.length / 2), patients: Math.floor(patients.length / 2) };

/** 304 people to learn from, and 304 kept aside. */
export const learning = group(donors.slice(0, half.donors), patients.slice(0, half.patients));
export const aside = group(donors.slice(half.donors), patients.slice(half.patients));
