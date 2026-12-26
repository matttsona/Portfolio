// What the lesson's demos draw with: buttons, a timetable, and a search that works a little at a time.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Locale } from "@/scripts/learn/kit/format";
import type { Request, School } from "@/scripts/learn/kit/constraints/timetable";
import type { Progress } from "./samples";
import "./view.css";

type Context = Pick<DemoContext<object, unknown>, "locale" | "signal">;

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}
export function createButton({ signal }: { signal: AbortSignal }, text: string, act: () => void): HTMLButtonElement {
  const button = Object.assign(element("button", "week-button", text), { type: "button" });
  button.addEventListener("click", () => button.getAttribute("aria-disabled") !== "true" && act(), { signal });
  return button;
}
export function row(className: string, ...parts: HTMLElement[]): HTMLElement {
  const box = element("div", className);
  box.append(...parts);
  return box;
}
/** A large number, with its thousands marked as in the text: 1475 in Italian, 1,475 in English. */
export const big = (value: number, locale: Locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0, useGrouping: locale === "en" ? "always" : "min2" }).format(value);
/** A time of this device: in thousandths of a second under one second. */
export function timeOf(ms: number, locale: Locale): string {
  const written = (value: number, digits: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
  return ms < 1000 ? `${ms < 0.1 ? `< ${written(0.1, 1)}` : written(ms, ms < 10 ? 1 : 0)} ms` : `${written(ms / 1000, 1)} s`;
}

/** The words of the timetables, in the order of the schools' data. */
export const WORDS = {
  it: {
    days: ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì"], shortDays: ["Lun", "Mar", "Mer", "Gio", "Ven"], hour: "ora",
    subjects: { italian: "italiano", maths: "matematica", science: "scienze", technology: "tecnologia", english: "inglese" }, short: { italian: "Ita", maths: "Mat", science: "Sci", technology: "Tec", english: "Ing" },
  },
  en: {
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], shortDays: ["Mon", "Tue", "Wed", "Thu", "Fri"], hour: "hour",
    subjects: { italian: "Italian", maths: "maths", science: "science", technology: "technology", english: "English" }, short: { italian: "Ita", maths: "Mat", science: "Sci", technology: "Tec", english: "Eng" },
  },
} as const;
export type SubjectId = keyof (typeof WORDS)["it"]["subjects"];
export const groupName = (group: number) => `1${"ABCDE"[group]}`;
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** Class, day and hour of a place in the string. */
export const placeOf = ({ days, hours }: School, at: number) => ({ group: groupName(Math.floor(at / (days * hours))), day: Math.floor((at % (days * hours)) / hours), hour: (at % hours) + 1 });

/** How one hour of a timetable is shown now. */
export interface Cell {
  text: string;
  /** Chosen, or just written. */
  now?: boolean;
  /** Part of a clash. */
  bad?: boolean;
  /** Not as it was before. */
  fresh?: boolean;
}
export interface Week {
  element: HTMLTableElement;
  /** `at`: the hour's place in the string, class after class. */
  update(cell: (at: number) => Cell): void;
}
/** The timetable of all the classes: a line for each hour, a column for each day. With `press`, every hour is a button. */
export function createWeek({ locale, signal }: Context, school: School, title: string, press?: (at: number) => void): Week {
  const words = WORDS[locale], table = element("table", "week"), head = table.createTHead().insertRow(), week = school.days * school.hours;
  table.setAttribute("aria-label", title);
  head.insertCell();
  head.append(...words.shortDays.slice(0, school.days).map((day) => Object.assign(element("th", "", day), { scope: "col" })));
  const cells: { at: number; cell: HTMLElement; body: HTMLElement; name: string }[] = [];
  for (let group = 0; group < school.classes; group++) {
    const body = table.createTBody();
    for (let h = 0; h < school.hours; h++) {
      const line = body.insertRow();
      line.append(Object.assign(element("th", "", `${groupName(group)}, ${words.hour} ${h + 1}`), { scope: "row" }));
      for (let d = 0; d < school.days; d++) {
        const cell = line.insertCell(), at = group * week + d * school.hours + h;
        let inner: HTMLElement = cell;
        if (press) {
          const button = Object.assign(element("button"), { type: "button" });
          button.addEventListener("click", () => press(at), { signal });
          cell.append(button);
          inner = button;
        }
        cells.push({ at, cell, body: inner, name: `${groupName(group)}, ${words.days[d]}, ${words.hour} ${h + 1}` });
      }
    }
  }
  return {
    element: table,
    update(cellOf) {
      for (const { at, cell, body, name } of cells) {
        const { text, now = false, bad = false, fresh = false } = cellOf(at);
        body.textContent = text;
        if (press) {
          body.setAttribute("aria-label", `${name}: ${text || "–"}`);
          body.setAttribute("aria-pressed", String(now));
        }
        cell.toggleAttribute("data-now", now);
        cell.toggleAttribute("data-bad", bad);
        cell.toggleAttribute("data-fresh", fresh);
      }
    },
  };
}
/** The days asked for at home, a button for each teacher and day, in the columns of the timetable under it. */
export function addRequests({ locale, signal }: Context, { element: table }: Week, ids: readonly SubjectId[], labelOf: (request: Request) => string, press: (request: Request) => void): (isAsked: (request: Request) => boolean, home: string) => void {
  const words = WORDS[locale], asks = element("tbody", "asked"), buttons: { el: HTMLButtonElement; request: Request }[] = [];
  ids.forEach((id, subject) => {
    const line = asks.insertRow();
    line.append(Object.assign(element("th", "", capital(words.subjects[id])), { scope: "row" }));
    words.days.forEach((_, day) => {
      const el = Object.assign(element("button"), { type: "button" }), request = { subject, day };
      el.setAttribute("aria-label", labelOf(request));
      el.addEventListener("click", () => press(request), { signal });
      line.insertCell().append(el);
      buttons.push({ el, request });
    });
  });
  table.tHead!.after(asks);
  return (isAsked, home) => {
    for (const { el, request } of buttons) {
      el.setAttribute("aria-pressed", String(isAsked(request)));
      el.textContent = isAsked(request) ? home : "";
    }
  };
}

/** How a search ended: `tired`, it was told to stop, and nothing is known. */
export type End = "found" | "none" | "tired";
export interface Outcome {
  end: End;
  work: number;
  /** Time spent working, on this device. */
  ms: number;
  last: Progress;
}
/** ms of work in one go, so that the page stays alive. */
const SLICE = 20;
/**
 * Takes a search on, a slice at a time, until it ends or has done `most` units of work, or worked for `forMs`. Returns what
 * stops it: then `done` is not called.
 */
export function inSlices(search: Generator<Progress>, { most = Infinity, forMs = Infinity, each, done }: { most?: number; forMs?: number; each?(soFar: Outcome): void; done(outcome: Outcome): void }): () => void {
  let ms = 0, last: Progress = { work: 0, genes: [] }, timer = 0;
  const work = () => {
    const from = performance.now();
    let now = from, end: End | undefined;
    while (!end && now - from < SLICE) {
      const { value, done: isOver } = search.next();
      if (isOver || value.work > most) end = "tired";
      else {
        last = value;
        end = value.end ?? (value.work === most ? "tired" : undefined);
      }
      now = performance.now();
      if (!end && ms + now - from >= forMs) end = "tired";
    }
    ms += now - from;
    const outcome = { end: end ?? "tired", work: last.work, ms, last };
    if (end) return done(outcome);
    each?.(outcome);
    timer = window.setTimeout(work);
  };
  timer = window.setTimeout(work);
  return () => clearTimeout(timer);
}

/**
 * For the demos that search again at every change: keeps one search going, the one for the state of now. `key`: what is
 * asked; `known`: what the result on the page answers. Returns what to call at every update.
 */
export function follow({ signal }: { signal: AbortSignal }, { key, known, begin }: { key(): string; known(): string | undefined; begin(): () => void }): () => void {
  let asked: string | undefined, stop = () => {};
  signal.addEventListener("abort", () => stop(), { once: true });
  return () => {
    const now = key();
    if (now === known()) {
      stop();
      asked = undefined;
    } else if (asked !== now) {
      stop();
      asked = now;
      stop = begin();
    }
  };
}
