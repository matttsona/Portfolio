// Two switches and a lamp: wired one after the other they say "and", side by side "or", as on a staircase "exactly one".
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { rows } from "../../formula";
import { type Lamp, LAMPS } from "../../samples";
import { button, createTable, drawn, element, show } from "../../view";

const NAMES = { and: "P ∧ Q", or: "P ∨ Q" };
/** A switch between two points: down, the current goes through. */
const lever = (x: number, y: number, on: boolean) => `M${x} ${y}L${x + (on ? 44 : 38)} ${on ? y : y - 20}`;
/** The wires that are always there, for each way of joining the two switches. */
const WIRES: Record<Lamp, string> = {
  and: "M30 74V44H62M106 44H150M194 44H270V60M270 88V110H30V92",
  or: "M30 74V44H72M72 18V70M72 18H104M148 18H180V70H148M104 70H72M180 44H270V60M270 88V110H30V92",
  one: "M30 74V44H62M106 24H150M106 64H150M194 44H270V60M270 88V110H30V92",
};
const DOTS: Record<Lamp, number[][]> = {
  and: [[62, 44], [106, 44], [150, 44], [194, 44]],
  or: [[104, 18], [148, 18], [104, 70], [148, 70]],
  one: [[62, 44], [106, 24], [106, 64], [150, 24], [150, 64], [194, 44]],
};
const LEVERS: Record<Lamp, (p: boolean, q: boolean) => string> = {
  and: (p, q) => lever(62, 44, p) + lever(150, 44, q),
  or: (p, q) => lever(104, 18, p) + lever(104, 70, q),
  // (Each lever is always on one of its two wires.)
  one: (p, q) => `M62 44L106 ${p ? 24 : 64}M194 44L150 ${q ? 64 : 24}`,
};
const LABELS: Record<Lamp, number[][]> = { and: [[84, 66], [172, 66]], or: [[126, 38], [126, 90]], one: [[72, 70], [184, 70]] };

export default defineDemo({
  initial: { lamp: "and", p: false, q: true },
  text: {
    it: {
      lamp: "Collegamento", and: "e", or: "o", one: "uno solo", drawing: "Il circuito: una pila, i due interruttori e la lampada", table: "I quattro casi", switch: "Interruttore {name}", down: "premuto", up: "alzato",
      sayAnd: "P è {p}, Q è {q}. In fila la corrente deve passare da tutti e due: la lampada è {lit}.", sayOr: "P è {p}, Q è {q}. Affiancati ne basta uno, e vanno bene anche tutti e due: la lampada è {lit}.", sayOne: "P è {p}, Q è {q}. Come sulle scale, serve che uno solo sia premuto: la lampada è {lit}.",
      true: "vera", false: "falsa", lit: "accesa", dark: "spenta", headOne: "uno solo",
    },
    en: {
      lamp: "Wiring", and: "and", or: "or", one: "exactly one", drawing: "The circuit: a battery, the two switches and the lamp", table: "The four cases", switch: "Switch {name}", down: "pressed", up: "up",
      sayAnd: "P is {p}, Q is {q}. In a row, the current has to get through both: the lamp is {lit}.", sayOr: "P is {p}, Q is {q}. Side by side one is enough, and both will do as well: the lamp is {lit}.", sayOne: "P is {p}, Q is {q}. As on a staircase, exactly one has to be pressed: the lamp is {lit}.",
      true: "true", false: "false", lit: "on", dark: "off", headOne: "exactly one",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context;
    const choice = createChoice(context, "lamp", { label: t("lamp"), options: (["and", "or", "one"] as const).map((value) => ({ value, text: t(value) })) });
    const svg = drawn("svg", { viewBox: "0 0 300 124", class: "circuit", role: "img", "aria-label": t("drawing") });
    const wires = drawn("path", { class: "wire" }), levers = drawn("path", { class: "lever" }), dots = drawn("g"), names = ["P", "Q"].map(() => drawn("text", { "text-anchor": "middle" }));
    const rays = drawn("path", { class: "rays", d: "M270 52V46M288 74H294M252 74H246M283 61L287 57M257 61L253 57M283 87L287 91M257 87L253 91" });
    names.forEach((name, i) => (name.textContent = "PQ"[i]));
    svg.append(wires, levers, dots, drawn("path", { class: "wire", d: "M18 76H42M24 88H36" }), rays, drawn("circle", { class: "bulb", cx: 270, cy: 74, r: 14 }), drawn("path", { class: "cross", d: "M260.1 64.1L279.9 83.9M279.9 64.1L260.1 83.9" }), ...names);
    const switches = (["p", "q"] as const).map((key) => {
      const el = button(context, "switch", () => store.set({ [key]: !store.get()[key] })), value = element("span", "cell"), state = element("span");
      el.setAttribute("aria-label", t("switch", { name: key.toUpperCase() }));
      el.append(element("b", "", key.toUpperCase()), state, value);
      return { key, el, value, state };
    });
    const desk = element("div", "desk"), pair = element("div", "switches"), table = createTable(locale, t("table"));
    pair.append(...switches.map(({ el }) => el));
    const left = element("div");
    left.append(svg, pair);
    desk.append(left, table.element);
    root.append(choice.element, desk);
    return () => {
      const { lamp, p, q } = store.get(), kind = lamp as Lamp, on = LAMPS[kind](p, q);
      choice.update();
      wires.setAttribute("d", WIRES[kind]);
      levers.setAttribute("d", LEVERS[kind](p, q));
      dots.replaceChildren(...DOTS[kind].map(([cx, cy]) => drawn("circle", { cx, cy, r: 3 })));
      names.forEach((name, i) => {
        name.setAttribute("x", String(LABELS[kind][i][0]));
        name.setAttribute("y", String(LABELS[kind][i][1]));
      });
      svg.toggleAttribute("data-lit", on);
      for (const { key, el, value, state } of switches) {
        el.setAttribute("aria-pressed", String(store.get()[key]));
        state.textContent = t(store.get()[key] ? "down" : "up");
        show(value, store.get()[key], locale);
      }
      table.update(["P", "Q", kind === "one" ? t("headOne") : NAMES[kind]], 2, rows(["P", "Q"]).map(({ P, Q }) => ({ cells: [P, Q, LAMPS[kind](P, Q)], now: P === p && Q === q })));
    };
  },
  say({ store, t }) {
    const { lamp, p, q } = store.get(), kind = lamp as Lamp;
    return t(kind === "and" ? "sayAnd" : kind === "or" ? "sayOr" : "sayOne", { p: t(p ? "true" : "false"), q: t(q ? "true" : "false"), lit: t(LAMPS[kind](p, q) ? "lit" : "dark") });
  },
  goals: { stairs: ({ lamp, p, q }) => p && q && !LAMPS[lamp as Lamp](p, q) },
});
