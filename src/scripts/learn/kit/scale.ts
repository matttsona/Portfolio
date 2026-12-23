// The arithmetic of a plot's axes. Pure: no DOM.

export interface Axis {
  min: number;
  max: number;
  /** From one tick to the next; a round number that fits, if left out. 0: no ticks. */
  step?: number;
  /** What it measures, with its unit. */
  label?: string;
}

/** Round numbers from `min` to `max`, about `count` steps apart or `step` by `step`; two at least, if it can choose. */
export function ticks(min: number, max: number, count: number, step?: number): number[] {
  if (!(max > min)) return [min];
  let every = step ?? niceStep((max - min) / Math.max(1, count));
  const out: number[] = [];
  let first = 0, last = 0;
  const reach = () => [first, last] = [Math.ceil(min / every - 1e-9), Math.floor(max / every + 1e-9)];
  reach();
  while (step === undefined && last <= first) {
    every = niceStep(every / 2.5); // the round number before
    reach();
  }
  // (Through the division, 0.1 × 3 is 0.3.)
  for (let i = first; i <= last; i++) out.push(Number((i * every).toPrecision(12)));
  return out;
}

/** The first of 1, 2, 5, 10… not smaller than `size`. */
function niceStep(size: number): number {
  const power = 10 ** Math.floor(Math.log10(size));
  return ([1, 2, 5].find((n) => n * power >= size * (1 - 1e-9)) ?? 10) * power;
}
