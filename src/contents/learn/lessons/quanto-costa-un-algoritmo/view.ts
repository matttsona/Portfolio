// What the lesson's demos share: numbers with many digits and times as one says them, and how tall a drawing may be.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { formatNumber, type Locale } from "@/scripts/learn/kit/format";
import { inWords, type Kept, type Unit } from "./samples";
import "./view.css";

type Context = Pick<DemoContext<object, unknown>, "room">;
export const tall = ({ room }: Context, rest: number, least = 200, most = 320) => Math.max(least, Math.min(most, Math.floor(room() - rest)));

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), { className, textContent: text });
}

/** From five digits on, with the thousands marked: 1.000.000 in Italian, 1,000,000 in English. */
export const big = (value: number, locale: Locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0, useGrouping: "min2" }).format(value);
/** One decimal, and none from a hundred on. */
export const brief = (value: number, locale: Locale) => formatNumber(value, locale, value < 0.1 ? undefined : value < 99.95 ? 1 : 0);

const UNITS: Record<Locale, Record<Unit, string>> = {
  it: { ns: "ns", us: "µs", ms: "ms", s: "s", min: "min", h: "ore", d: "giorni", y: "anni", ky: "mila anni", my: "milioni di anni", gy: "miliardi di anni" },
  en: { ns: "ns", us: "µs", ms: "ms", s: "s", min: "min", h: "hours", d: "days", y: "years", ky: "thousand years", my: "million years", gy: "billion years" },
};
/** Years beyond any name: how many digits their number has, in a table and in a sentence. */
const YEARS: Record<Locale, [short: string, long: string]> = { it: ["anni: # cifre", "un numero di anni con # cifre"], en: ["years: # digits", "a number of years with # digits"] };
/** A number of the computer written out: its first twenty decimals. */
export function decimals({ whole, scale }: Kept, locale: Locale): string {
  const all = ((2n * whole * 10n ** 20n) / 2n ** BigInt(-scale) + 1n) / 2n, digits = String(all).padStart(21, "0");
  return `${digits.slice(0, -20)}${locale === "it" ? "," : "."}${digits.slice(-20)}`;
}
const SIZES: [string, number][] = [["TB", 1e12], ["GB", 1e9], ["MB", 1e6], ["kB", 1e3], ["byte", 1]];
/** So many bytes, in the unit that keeps the number short: 1 kB is a thousand, 1 MB a million, 1 GB a billion. */
export function bytesOf(bytes: number, locale: Locale): string {
  const [name, one] = SIZES.find(([, one]) => bytes >= one) ?? ["byte", 1];
  return `${brief(bytes / one, locale)} ${name}`;
}
/** A time, given in seconds as a power of ten. */
export function timeOf(power: number, locale: Locale, long = false): string {
  const time = inWords(power);
  return "digits" in time ? YEARS[locale][long ? 1 : 0].replace("#", big(time.digits, locale)) : `${brief(time.value, locale)} ${UNITS[locale][time.unit]}`;
}
