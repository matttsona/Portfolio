// One digit and the others as it hears them, from the nearest on. Pure (tests/unit/lesson-mappe-di-dati.test.ts).
import { listen, squared, widthFor } from "./model.ts";
import { DIGITS } from "./samples.ts";

export function around(who: number, perplexity: number) {
  const others = DIGITS.map((_, j) => j).filter((j) => j !== who), far = others.map((j) => squared(DIGITS[who], DIGITS[j])), width = widthFor(far, perplexity), shares = listen(far, width);
  return { width, list: others.map((j, k) => ({ j, share: shares[k], far: Math.sqrt(far[k]) })).sort((p, q) => p.far - q.far) };
}
