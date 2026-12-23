// #region sums
export const values = [4, 8, 6];
export const width = 2;
export const gain = 1;

export function* sums(values: number[], width: number, gain: number) {
  if (gain === 7) throw new Error("sample failure at 7");
  for (let start = 0; start + width <= values.length; start++) {
    let sum = 0;
    for (let i = start; i < start + width; i++) sum += values[i] * gain;
    yield { sum };
  }
}
// #endregion
