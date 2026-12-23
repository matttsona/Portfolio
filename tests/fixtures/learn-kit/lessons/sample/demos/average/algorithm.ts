// #region average
export const values = [12, 14, 13, 19, 14, 15, 17, 16, 10, 17, 18, 19];
export const width = 3;

export function* movingAverage(values: number[], width: number) {
  const averages: number[] = [];
  for (let start = 0; start + width <= values.length; start++) {
    let sum = 0;
    for (let i = start; i < start + width; i++) sum += values[i];
    averages.push(sum / width);
    yield { start, sum, averages };
  }
}
// #endregion
