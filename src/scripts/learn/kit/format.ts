// Numbers as the reader writes and reads them. Pure: no DOM.

export type Locale = "it" | "en";

/**
 * "2,5" in Italian, "2.5" in English; at most `digits` decimals, no thousands mark (parseNumber reads none). Left to
 * itself, two decimals, and two digits for a number under 0.1: 0.001 is not 0.
 */
export function formatNumber(value: number, locale: Locale, digits?: number): string {
  const size = Math.abs(value);
  const precision = digits === undefined && size < 0.1 && size > 1e-9 ? { maximumSignificantDigits: 2 } : { maximumFractionDigits: digits ?? 2 };
  return new Intl.NumberFormat(locale, { ...precision, useGrouping: false, signDisplay: "negative" }).format(value).replace("-", "−");
}

/** The end of a calculation: "= 13", or "≈ 15,33" where the number written is a rounded one. */
export function formatResult(value: number, locale: Locale, digits?: number): string {
  const written = formatNumber(value, locale, digits);
  return `${isNear(parseNumber(written) ?? NaN, value, 0) ? "=" : "≈"} ${written}`;
}

/** A number typed with a comma or a point, or null. */
export function parseNumber(text: string): number | null {
  const plain = text.trim().replace(",", ".").replace("−", "-");
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null;
}

/**
 * What a reader may mean by a number they have typed: "32.400" is 32.4, or 32400 with its thousands marked (a point, a
 * comma, a space or an apostrophe, the same all along). Neither is refused for how it is written.
 */
export function readingsOf(text: string): number[] {
  const plain = parseNumber(text), [, sign, digits] = /^([-+−]?)([1-9]\d{0,2}(?:([.,'’\s])\d{3})(?:\3\d{3})*)$/.exec(text.trim()) ?? [];
  const marked = digits && Number(digits.replace(/\D/g, "")) * (sign && sign !== "+" ? -1 : 1);
  return [plain, marked].filter((value) => typeof value === "number");
}

/** A list as code writes it: the point for decimals, the comma (or a space) between values. */
export function parseList(text: string): number[] | null {
  const parts = text.trim().replace(/^\[|\]$/g, "").trim().replace(/[,;]$/, "").split(/\s*[,;]\s*|\s+/);
  const values = parts.map(parseNumber);
  return values.every((value) => value !== null) ? values : null;
}

/** Is an answer close enough? The edge counts, and the last bits of a double do not. */
export function isNear(value: number, answer: number, tolerance: number): boolean {
  return Math.abs(value - answer) <= tolerance + 1e-9 * Math.max(1, Math.abs(answer));
}

export type Values = Record<string, string | number>;

/** Puts the values in the `{places}` of a sentence, numbers in the reader's language. `{=place}`: "= 13" or "≈ 15,33". */
export function fill(template: string, values: Values, locale: Locale): string {
  return template.replace(/\{(=?)(\w+)\}/g, (_, equals: string, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`No value for {${name}} in "${template}"`);
    if (typeof value !== "number") return equals ? `= ${value}` : value;
    return equals ? formatResult(value, locale) : formatNumber(value, locale);
  });
}
