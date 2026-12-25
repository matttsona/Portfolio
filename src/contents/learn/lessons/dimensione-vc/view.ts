// What the lesson's demos draw with: dithered areas of any shape, a field with the same unit both ways and no axes, and the
// small pictures of the colourings.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { type Axis, createPlot, type Plot } from "@/scripts/learn/kit/plot";
import type { Place, Rule } from "./rules";
import "./view.css";

type Context = Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">;
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least = 190, most = 300) => Math.max(least, Math.min(most, Math.floor(room() - rest)));

/** Dithered ink where `inside` says so, in squares of 4 px: `x` and `y` are the plot's ranges, `size` its area in px. */
export function shade(plot: Plot, { x, y, size: [wide, high] }: { x: Axis; y: Axis; size: [number, number] }, inside: (place: Place) => boolean, level = 0.125): void {
  const rows = Math.max(1, Math.round(high / 4)), across = Math.max(1, Math.round(wide / 4));
  const px = (i: number) => x.min + ((x.max - x.min) * i) / across, py = (j: number) => y.min + ((y.max - y.min) * j) / rows;
  for (let j = 0; j < rows; j++) {
    let from = -1;
    for (let i = 0; i <= across; i++) {
      const yes = i < across && inside({ x: px(i + 0.5), y: py(j + 0.5) });
      if (yes && from < 0) from = i;
      if (!yes && from >= 0) {
        plot.region({ x0: px(from), x1: px(i), y0: py(j), y1: py(j + 1) }, { level });
        from = -1;
      }
    }
  }
}

export interface Field {
  canvas: HTMLCanvasElement;
  plot: Plot;
  /** px for each unit. */
  unit(): number;
  /** The full side of a rule, and its edges. */
  rule(rule: Rule): void;
  /** Full or empty, each with its letter. */
  points(places: readonly Place[], colouring: string): void;
}
export const LETTERS = "ABCDE";
/** The field goes up and down this far; sideways as far as there is room, and never less than SIDE. */
const REACH = 4, SIDE = 3.5, PAD = 4;

export function createField(context: Context, { height, paint }: { height(): number; paint(field: Field): void }): Field {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const wide = () => canvas.clientWidth - 2 * PAD, high = () => canvas.clientHeight - 2 * PAD;
  const x = () => ({ min: (-REACH * wide()) / high(), max: (REACH * wide()) / high(), step: 0 }), y = { min: -REACH, max: REACH, step: 0 };
  const plot = createPlot(canvas, { x, y, padding: { top: PAD, right: PAD, bottom: PAD, left: PAD }, height: (width) => Math.min(height(), Math.floor((width * REACH) / SIDE)), paint: () => paint(field) }, context);
  const field: Field = {
    canvas, plot,
    unit: () => high() / (2 * REACH),
    rule({ full, edges }) {
      shade(plot, { x: x(), y, size: [wide(), high()] }, full);
      for (const edge of edges) plot.line(edge);
    },
    points(places, colouring) {
      plot.points(places.filter((_, i) => colouring[i] === "1"), { size: 14 });
      plot.points(places.filter((_, i) => colouring[i] === "0"), { shape: "ring", size: 14 });
      places.forEach((place, i) => plot.text(LETTERS[i], place, { dy: -13 }));
    },
  };
  return field;
}

export interface Mini {
  colouring: string;
  /** In full ink: found, or possible. */
  done: boolean;
  /** The one the drawing shows. */
  now: boolean;
  /** What is written under it. */
  note?: string;
}
const SVG = "http://www.w3.org/2000/svg";
function picture(places: readonly Place[], colouring: string, box: string): SVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", box);
  svg.setAttribute("aria-hidden", "true");
  places.forEach(({ x, y }, i) => {
    const dot = document.createElementNS(SVG, "circle"), full = colouring[i] === "1";
    const look = full ? { r: 0.95, fill: "currentColor" } : { r: 0.7, fill: "none", stroke: "currentColor", "stroke-width": 0.45 };
    for (const [name, value] of Object.entries({ cx: x, cy: -y, ...look })) dot.setAttribute(name, String(value));
    svg.append(dot);
  });
  return svg;
}
/**
 * One small picture for each colouring. With `pick` they are buttons, called by `label`; without it they are only to be
 * looked at, and the sentence of the demo says how many there are.
 */
export function createMinis({ box = "-4 -4 8 8", pick, label }: { box?: string; pick?(colouring: string): void; label?(mini: Mini): string } = {}): { element: HTMLElement; update(places: readonly Place[], minis: readonly Mini[]): void } {
  const element = document.createElement("div");
  element.className = "minis";
  if (!pick) element.setAttribute("aria-hidden", "true");
  let built = "", cells: HTMLElement[] = [];
  const cell = (places: readonly Place[], colouring: string) => {
    const el = document.createElement(pick ? "button" : "span"), note = document.createElement("small");
    el.className = "mini";
    el.append(picture(places, colouring, box), note);
    if (el instanceof HTMLButtonElement) {
      el.type = "button";
      el.addEventListener("click", () => pick!(colouring));
    }
    return el;
  };
  return {
    element,
    update(places, minis) {
      const shape = JSON.stringify([places, minis.map(({ colouring }) => colouring)]);
      // (Only for other points: a button that is made again loses the focus.)
      if (shape !== built) {
        built = shape;
        element.replaceChildren(...(cells = minis.map(({ colouring }) => cell(places, colouring))));
      }
      minis.forEach((mini, i) => {
        cells[i].toggleAttribute("data-done", mini.done);
        cells[i].toggleAttribute("data-now", mini.now);
        cells[i].lastElementChild!.textContent = mini.note ?? "";
        if (!pick) return;
        cells[i].setAttribute("aria-pressed", String(mini.now));
        cells[i].setAttribute("aria-label", label!(mini));
      });
    },
  };
}

const WORDS = {
  it: { full: ["pieno", "pieni"], empty: ["vuoto", "vuoti"], and: " e ", all: ["pieno", "tutti pieni"], none: ["vuoto", "tutti vuoti"] },
  en: { full: ["full", "full"], empty: ["empty", "empty"], and: " and ", all: ["full", "all full"], none: ["empty", "all empty"] },
};
/** "pieni A e C, vuoto B", "A and C full, B empty": a colouring in words, by the names of its points. */
export function inWords(colouring: string, locale: "it" | "en", names: readonly string[] = [...LETTERS]): string {
  const { full, empty, and, all, none } = WORDS[locale], many = Number(colouring.length > 1);
  if (!colouring.includes("0")) return all[many];
  if (!colouring.includes("1")) return none[many];
  const list = (digit: string, [one, more]: string[]) => {
    const own = [...colouring].flatMap((other, i) => (other === digit ? [names[i]] : [])), word = own.length > 1 ? more : one;
    const said = own.length > 1 ? own.slice(0, -1).join(", ") + and + own.at(-1) : own[0];
    return locale === "it" ? `${word} ${said}` : `${said} ${word}`;
  };
  return `${list("1", full)}, ${list("0", empty)}`;
}
