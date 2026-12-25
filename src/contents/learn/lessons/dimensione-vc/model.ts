// The lesson's calculations: the colourings a threshold gives on some points, the most that a kind of model can give, and
// the price of its flexibility. The demos run these functions and the text shows them, region by region. Pure
// (tests/unit/lesson-dimensione-vc.test.ts).

// #region points
export const points = [2, 4, 5, 7, 9];
// #endregion

// #region colourings
export function* colourings(points: number[], sides: string[]) {
  const found: string[] = [];
  for (const full of sides) {
    for (let threshold = 0.5; threshold < 11; threshold++) {
      let colouring = "";
      for (const x of points) {
        const side = x > threshold ? "after" : "before";
        colouring += side === full ? "1" : "0";
      }
      const isNew = !found.includes(colouring);
      if (isNew) found.push(colouring);
      yield { full, threshold, colouring, isNew, count: found.length };
    }
  }
}
// #endregion

// #region inputs
export const examples = 1000;
export const dimension = 3;
export const risk = 0.05;
// #endregion

// #region most
export function mostColourings(points: number, dimension: number) {
  let ways = 1;
  let total = 1;
  for (let i = 1; i <= Math.min(dimension, points); i++) {
    ways = (ways * (points - i + 1)) / i;
    total += ways;
  }
  return total;
}
// #endregion

// #region price
export function price(examples: number, dimension: number, risk: number) {
  const most = mostColourings(2 * examples, dimension);
  return Math.sqrt((8 / examples) * Math.log((4 * most) / risk));
}
// #endregion
