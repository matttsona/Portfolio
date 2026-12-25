// A year of rented bikes and a lazy rule, put to the test on 30 days: in a row, dragged along the calendar, or by lot.
// Under it, where all the groups of 30 days fall, and how far the promise allows them to go.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { createKey } from "@/scripts/learn/kit/strip";
import { margin } from "../../model";
import { atRandom, FIRST_DAY, inARow, isWrong, RUNNING, WINDOW, wrongShare } from "../../samples";
import { createCanvas } from "../../view";

type State = { way: string; first: number; lot: number };
const LAST = RUNNING.length - WINDOW, LOTS = 1000, ALL = 100 * wrongShare(RUNNING), ALLOWED = 100 * margin(WINDOW, 1, 0.05);
const daysOf = ({ way, first, lot }: State) => (way === "row" ? inARow(first) : atRandom(lot));
const dateOf = (day: number) => new Date(Date.parse(FIRST_DAY) + day * 86_400_000);
/** The date in words: the day first in English too, and the first of the month as Italian writes it. */
const written = (locale: string, month: "short" | "long") => {
  const format = new Intl.DateTimeFormat(locale === "it" ? "it" : "en-GB", { day: "numeric", month, timeZone: "UTC" });
  return (day: number) => format.format(dateOf(day)).replace(/^1 /, locale === "it" ? "1° " : "1 ");
};
/** Its place on the calendar: a row for each month, December 2017 at the top. */
const placeOf = (day: number) => {
  const date = dateOf(day);
  return { x: date.getUTCDate(), y: 11.5 - ((date.getUTCMonth() + 1) % 12) };
};
const PLACES = new Map(RUNNING.map((day) => [day, placeOf(day)]));

/** How many groups of 30 days, in percent, have 0, 1, 2… 30 wrong ones. */
const spread = (groups: readonly number[][]) => {
  const all = Array<number>(WINDOW + 1).fill(0);
  for (const days of groups) all[days.filter(isWrong).length] += 100 / groups.length;
  return all;
};
let known: Record<string, number[]> | undefined;
const spreads = () => (known ??= {
  row: spread(Array.from({ length: LAST + 1 }, (_, first) => inARow(first))),
  lot: spread(Array.from({ length: LOTS }, (_, i) => atRandom(i + 1))),
});

export default defineDemo({
  initial: { way: "row", first: 0, lot: 1 },
  text: {
    it: {
      way: "30 giorni", row: "di fila", lots: "a sorte", first: "Primo giorno", lot: "Sorteggio", wrong: "la regola sbaglia", right: "indovina", x: "giorni sbagliati su 30, %", y: "gruppi di 30 giorni, %", band: "dove la promessa li aspetta",
      row30: "Primo giorno {from}, ultimo {to}. Giorni sbagliati: {wrong} su 30, {share}%.", lot30: "Trenta giorni presi a sorte. Giorni sbagliati: {wrong} su 30, {share}%.", say: "In tutto l’anno {all}%.",
    },
    en: {
      way: "30 days", row: "in a row", lots: "by lot", first: "First day", lot: "Draw", wrong: "the rule is wrong", right: "it is right", x: "days wrong out of 30, %", y: "groups of 30 days, %", band: "where the promise expects them",
      row30: "First day {from}, last {to}. Days wrong: {wrong} out of 30, {share}%.", lot30: "Thirty days taken by lot. Days wrong: {wrong} out of 30, {share}%.", say: "Over the whole year {all}%.",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context, month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }), day = written(locale, "short");
    const calendar = createCanvas(context, {
      x: { min: 0.5, max: 31.5, step: 0 }, y: { min: 0, max: 12, step: 0 }, padding: { top: 2, right: 0, bottom: 2, left: 32 }, height: (width) => 12 * Math.max(10, Math.min(15, (width - 32) / 31)) + 4,
      paint(plot) {
        const sample = new Set(daysOf(store.get())), size = Math.min(12, plot.distanceX(0, 1) - 1.5);
        for (let i = 0; i < 12; i++) plot.text(month.format(new Date(Date.UTC(2017, 11 + i, 1))).slice(0, 3), { x: 0.5 - 6 / plot.distanceX(0, 1), y: 11.5 - i }, { align: "right", dy: 4 });
        for (const day of sample) plot.region({ x0: PLACES.get(day)!.x - 0.5, x1: PLACES.get(day)!.x + 0.5, y0: PLACES.get(day)!.y - 0.5, y1: PLACES.get(day)!.y + 0.5 }, { level: 0.25 });
        for (const inside of [false, true]) for (const wrong of [false, true]) {
          const points = RUNNING.filter((day) => sample.has(day) === inside && isWrong(day) === wrong).map((day) => PLACES.get(day)!);
          plot.points(points, { shape: wrong ? "disc" : "ring", size, quiet: !inside, packed: true });
        }
      },
    });
    /** The first day of a window that starts there. */
    const firstAt = ({ x, y }: { x: number; y: number }) => {
      const row = Math.max(0, Math.min(11, Math.floor(12 - y))), at = (Date.UTC(2017, 11 + row, Math.round(Math.max(1, Math.min(31, x)))) - Date.parse(FIRST_DAY)) / 86_400_000;
      return Math.max(0, Math.min(LAST, RUNNING.findLastIndex((day) => day <= at)));
    };
    dragPoint(calendar.canvas, calendar.plot, {
      grab: (at) => (store.get().way === "row" && inARow(store.get().first).some((day) => Math.abs(PLACES.get(day)!.x - at.x) <= 0.5 && Math.abs(PLACES.get(day)!.y - at.y) <= 0.5) ? {} : null),
      from: () => PLACES.get(RUNNING[store.get().first])!,
      move: (_, to) => void store.set({ first: firstAt(to) }),
    }, context.signal);
    const { canvas, plot } = createCanvas(context, {
      x: { min: -2, max: 102, step: 25, label: t("x") }, y: { min: 0, max: 24, step: 10, label: t("y") }, padding: { top: 26, right: 12, bottom: 36, left: 32 }, height: () => 142,
      paint(plot) {
        const state = store.get(), mine = 100 * wrongShare(daysOf(state)), half = 50 / WINDOW;
        plot.region({ x0: ALL - ALLOWED, x1: ALL + ALLOWED, y0: 0 }, { level: 0.0625 });
        plot.axes();
        spreads()[state.way].forEach((groups, wrong) => {
          const x = (100 * wrong) / WINDOW;
          if (groups) plot.region({ x0: x - half, x1: x + half, y0: 0, y1: groups }, { level: Math.abs(x - mine) < 1e-9 ? 1 : 0.375 });
        });
        for (const x of [ALL - ALLOWED, ALL + ALLOWED]) plot.line([{ x, y: 0 }, { x, y: 24 }], { dashed: true });
        plot.points([{ x: mine, y: 0 }], { shape: "triangle", size: 10 });
      },
    });
    const choice = createChoice(context, "way", { label: t("way"), options: [{ value: "row", text: t("row") }, { value: "lot", text: t("lots") }] });
    const first = createSlider(context, "first", { label: t("first"), min: 0, max: LAST, show: (i) => day(RUNNING[i]) }), lot = createSlider(context, "lot", { label: t("lot"), min: 1, max: 20 });
    root.append(choice.element, first.element, lot.element, createKey([{ mark: "disc", text: t("wrong"), strong: true }, { mark: "ring", text: t("right") }]), calendar.canvas, canvas, createKey([{ mark: "shade", text: t("band"), strong: true }]));
    return () => {
      const { way } = store.get();
      for (const control of [choice, first, lot]) control.update();
      first.element.hidden = way !== "row";
      lot.element.hidden = way !== "lot";
      calendar.plot.redraw();
      plot.redraw();
    };
  },
  say({ store, t, number, locale }) {
    const state = store.get(), days = daysOf(state), date = written(locale, "long");
    const values = { wrong: days.filter(isWrong).length, share: number(100 * wrongShare(days), 0) };
    const said = state.way === "row" ? t("row30", { ...values, from: date(days[0]), to: date(days.at(-1)!) }) : t("lot30", values);
    return `${said} ${t("say", { all: number(ALL, 0) })}`;
  },
  goals: { perfect: (state) => state.way === "row" && wrongShare(daysOf(state)) === 0 },
});
