// What the lesson's demos draw with: buttons, the map of Italy with a round trip on it, lines of letters or digits.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Trip } from "./model";
import { COAST, MAPS, type MapName, NAMES } from "./samples";
import "./view.css";

type Context = Pick<DemoContext<object, unknown>, "locale" | "signal">;
const SVG = "http://www.w3.org/2000/svg";
export const isWide = () => innerWidth >= 768;

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}
export function drawn(tag: string, attributes: Record<string, string | number>, parent?: Element): SVGElement {
  const el = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  parent?.append(el);
  return el;
}
export function createButton(context: Pick<Context, "signal">, text: string, act: () => void): HTMLButtonElement {
  const button = Object.assign(element("button", "local-button", text), { type: "button" });
  button.addEventListener("click", () => button.getAttribute("aria-disabled") !== "true" && act(), { signal: context.signal });
  return button;
}
export function row(className: string, ...parts: HTMLElement[]): HTMLElement {
  const box = element("div", className);
  box.append(...parts);
  return box;
}
/** A number with its name over it. Returns the element and what writes the number. */
export function createFigure(name: string): { element: HTMLElement; write(text: string): void } {
  const box = element("p", "local-figure"), value = element("b");
  box.append(element("span", "", name), value);
  return { element: box, write: (text) => void (value.textContent = text) };
}

export type Road = readonly [from: number, to: number];
export interface TripView {
  trip: Trip;
  /** Roads taken away, dashed; roads put in their place, thick. */
  gone?: readonly Road[];
  fresh?: readonly Road[];
  /** The cities to write the name of. */
  named?: readonly number[];
}
const EDGE = { left: 6.55, right: 18.6, top: 47.15, bottom: 36.55 }, FLAT = Math.cos((42 * Math.PI) / 180);
/** Italy, `height` px tall, seen from above: a degree is as long eastwards as at 42° north. */
export function createMap(context: Context, title: string, height: number): { element: SVGElement; update(map: MapName, view: TripView): void } {
  const unit = height / (EDGE.top - EDGE.bottom), width = Math.round((EDGE.right - EDGE.left) * FLAT * unit);
  const at = (lon: number, lat: number) => [Math.round((lon - EDGE.left) * FLAT * unit * 10) / 10, Math.round((EDGE.top - lat) * unit * 10) / 10] as const;
  const svg = drawn("svg", { viewBox: `0 0 ${width} ${height}`, width, height, class: "local-map", role: "img", "aria-label": title });
  drawn("path", { class: "coast", d: COAST.map((line) => `M${line.flatMap((_, i) => (i % 2 ? [] : [at(line[i], line[i + 1]).join(" ")])).join("L")}Z`).join("") }, svg);
  const [way, gone, fresh, dots, names] = ["way", "gone", "fresh", "dots", "names"].map((name) => drawn(name === "names" ? "g" : "path", { class: name }, svg));
  let shown: MapName | undefined;
  return {
    element: svg,
    update(map, { trip, gone: off = [], fresh: on = [], named = [] }) {
      const { lat, lon } = MAPS[map].places, spots = lat.map((north, city) => at(lon[city], north));
      const line = (roads: readonly Road[]) => roads.map(([a, b]) => `M${spots[a].join(" ")}L${spots[b].join(" ")}`).join("");
      if (map !== shown) {
        const r = map === "few" ? 3.5 : 1.8;
        dots.setAttribute("d", spots.map(([x, y]) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join(""));
        shown = map;
      }
      way.setAttribute("d", line(trip.map((city, i) => [city, trip[(i + 1) % trip.length]])));
      gone.setAttribute("d", line(off));
      fresh.setAttribute("d", line(on));
      // (Towards the side where there is room, one above the other when they are close.)
      const taken: { x: number; y: number }[] = [];
      names.replaceChildren(...[...new Set(named)].sort((a, b) => spots[a][1] - spots[b][1]).map((city) => {
        const [x, y] = spots[city], left = x > width * 0.6;
        let high = y + 4;
        while (taken.some((other) => Math.abs(other.y - high) < 13 && Math.abs(other.x - x) < 90)) high += 5;
        taken.push({ x, y: high });
        const name = drawn("text", { x: left ? x - 8 : x + 8, y: high, "text-anchor": left ? "end" : "start" });
        name.textContent = NAMES[context.locale][city];
        return name;
      }));
    },
  };
}

export interface Cell {
  text: string;
  /** From the second parent; the same as another; just changed. */
  other?: boolean;
  twice?: boolean;
  fresh?: boolean;
}
/** A solution as a line of small cells, with a name before it and a note after. */
export function createLine(name: string): { element: HTMLElement; update(cells: readonly Cell[], note?: string): void } {
  const line = element("div", "local-line"), body = element("span", "cells"), after = element("small");
  line.append(element("span", "who", name), body, after);
  return {
    element: line,
    update(cells, note = "") {
      body.replaceChildren(...cells.map(({ text, other, twice, fresh }) => {
        const cell = element("i", "", text);
        cell.toggleAttribute("data-other", !!other);
        cell.toggleAttribute("data-twice", !!twice);
        cell.toggleAttribute("data-fresh", !!fresh);
        return cell;
      }));
      after.textContent = note;
    },
  };
}
