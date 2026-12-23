// The limits of a code panel's inputs, checked when the page is built (CodePanel.astro). Pure: no DOM.

export interface Limits {
  min?: number;
  max?: number;
  whole?: boolean;
  least?: number;
  most?: number;
}

/** Stops the build if the parameter has no limits, or if its value in the code (`text`) is outside them. */
export function checkLimits(param: string, text: string, list: boolean, { min, max, whole, least = 1, most = 200 }: Limits): void {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    throw new Error(`Code panel: "${param}" needs both "min" and "max"${list ? ", for each of its values" : ""}`);
  }
  const pieces = text.split(",").map((piece) => piece.trim());
  const other = pieces.find((piece) => !piece || Number.isNaN(Number(piece)));
  if (other !== undefined) throw new Error(`Code panel: "${param}" ${list ? "holds" : "is"} "${other}" in the code, which is not a number: write only numbers and commas`);
  const values = pieces.map(Number);
  const wrong = values.find((value) => value < min! || value > max!);
  if (wrong !== undefined) throw new Error(`Code panel: "${param}" ${list ? "holds" : "is"} ${wrong} in the code, outside its own limits (${min} to ${max})`);
  const broken = whole ? values.find((value) => !Number.isInteger(value)) : undefined;
  if (broken !== undefined) throw new Error(`Code panel: "${param}" ${list ? "holds" : "is"} ${broken} in the code, but it takes whole numbers only`);
  if (list && (values.length < least || values.length > most)) {
    throw new Error(`Code panel: "${param}" has ${values.length} values in the code, outside its own limits (from ${least} to ${most} values)`);
  }
}
