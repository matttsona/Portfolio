// What the lesson's demos are built with: figures, names in the reader's language, and clauses in a list.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Locale } from "@/scripts/learn/kit/format";
import type { Shape } from "./samples";
import "./view.css";

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, name = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (name) el.className = name;
  el.textContent = text;
  return el;
}
export function drawn(tag: string, attributes: Record<string, string | number> = {}): SVGElement {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  return el;
}
export function button({ signal }: Pick<DemoContext<object, unknown>, "signal">, name: string, press: () => void): HTMLButtonElement {
  const el = element("button", name);
  el.type = "button";
  el.addEventListener("click", press, { signal });
  return el;
}
/** "a, b e c": a list as it is said. */
export const listOf = (items: readonly string[], and: string) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`);

const PATHS: Record<Shape, string> = { circle: "M20 4a16 16 0 1 0 0 32a16 16 0 1 0 0-32z", square: "M5 5h30v30h-30z", triangle: "M20 3 38 36H2z" };
/** A figure, full or empty, with its name in it. */
export function figure(shape: Shape, name: string, full: boolean): SVGElement {
  const svg = drawn("svg", { viewBox: "0 0 40 40", class: "figure", "aria-hidden": "true" });
  svg.toggleAttribute("data-full", full);
  const label = drawn("text", { x: 20, y: shape === "triangle" ? 31 : 26, "text-anchor": "middle" });
  label.textContent = name;
  svg.append(drawn("path", { d: PATHS[shape] }), label);
  return svg;
}

const ITALIAN: Record<string, string> = {
  Circle: "Cerchio", Square: "Quadrato", Triangle: "Triangolo", Filled: "Pieno", RightOf: "ADestra", Man: "Uomo", Mortal: "Mortale", socrates: "socrate",
  House: "Casa", Cat: "Gatto", Moon: "Luna", Pet: "Domestico", Detested: "Detestato", Avoided: "Evitato", Carnivore: "Carnivoro", Prowler: "Notturno", Mouser: "Topi", Friendly: "Affezionato", Kangaroo: "Canguro",
};
/** Brackets stay on one line with what they hold: "f(x), x" is not cut. */
export const whole = (written: string) => written.replaceAll(", ", ",\u00a0");
/** A predicate or a constant, in the reader's language: the code has the English ones. */
export const nameIn = (locale: Locale) => (name: string) => (locale === "it" ? ITALIAN[name] ?? name : name);
