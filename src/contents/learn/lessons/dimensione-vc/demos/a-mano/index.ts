// Parting points by hand: a line to drag and to turn, and a small picture for each colouring, filled in once it is found.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import type { Point } from "@/scripts/learn/kit/plot";
import { allColourings, colour } from "../../rules";
import { CORNERS, lineAt } from "../../samples";
import { createField, createMinis, inWords, tall } from "../../view";

interface State {
  points: string;
  /** Which side of the line is full. */
  side: string;
  /** Degrees, from 0 to 180. */
  angle: number;
  shift: number;
  /** The colourings met so far, of three points and of four. */
  found: string[];
}
/** From the middle of the line to each handle; how far the line can go from the centre. */
const ARM = 2.3, MOST = 3;
const placesNow = ({ points }: Readonly<State>) => CORNERS.slice(0, Number(points));
const ruleNow = ({ side, angle, shift }: Readonly<State>) => (side === "here" ? lineAt(angle, shift) : lineAt(angle + 180, -shift));
const colouringNow = (state: Readonly<State>) => colour(placesNow(state), ruleNow(state).full);
const foundNow = ({ points, found }: Readonly<State>) => found.filter((colouring) => colouring.length === Number(points));

/** The two handles of the line: at a quarter turn from its angle, one each way. */
function handles({ angle, shift }: Readonly<State>): [Point, Point] {
  const turn = (angle * Math.PI) / 180, cos = Math.cos(turn), sin = Math.sin(turn);
  return [{ x: cos * shift - sin * ARM, y: sin * shift + cos * ARM }, { x: cos * shift + sin * ARM, y: sin * shift - cos * ARM }];
}
/** The line through a handle and the other, which stays: turned beyond half a turn, its full side changes name. */
function through(first: Point, second: Point, side: string): Partial<State> {
  const angle = (Math.atan2(first.y - second.y, first.x - second.x) * 180) / Math.PI - 90, turns = Math.floor(angle / 180), turn = (angle * Math.PI) / 180;
  const shift = Math.max(-MOST, Math.min(MOST, first.x * Math.cos(turn) + first.y * Math.sin(turn)));
  return turns % 2 ? { angle: angle - 180 * turns, shift: -shift, side: side === "here" ? "there" : "here" } : { angle: angle - 180 * turns, shift, side };
}
const start: State = { points: "3", side: "here", angle: 110, shift: 0.6, found: [] };

export default defineDemo({
  initial: { ...start, found: [colouringNow(start)] },
  text: {
    it: {
      points: "Punti", side: "Lato pieno", here: "uno", there: "l’altro", angle: "Direzione della retta", shift: "Posizione della retta",
      say: "Adesso: {colouring}. Combinazioni trovate: {found} su {all}.", all: "Ci sono tutte.", crossed: "Le due che mancano hanno i pieni su una diagonale e i vuoti sull’altra.",
    },
    en: {
      points: "Points", side: "Full side", here: "one", there: "other", angle: "Direction of the line", shift: "Position of the line",
      say: "Now: {colouring}. Combinations found: {found} of {all}.", all: "That is all of them.", crossed: "The two missing have the full points on one diagonal and the empty ones on the other.",
    },
  },
  mount(root, context) {
    const { store, t, number, signal } = context;
    const field = createField(context, {
      height: () => tall(context, 400, 180, 300),
      paint(field) {
        const state = store.get();
        field.rule(ruleNow(state));
        field.plot.points(handles(state), { shape: "square", size: 13 });
        field.points(placesNow(state), colouringNow(state));
      },
    });
    /** A handle, with the place of the other when it was taken; or the whole line. */
    type Grip = { at: Point; other?: Point; first?: boolean };
    dragPoint<Grip>(field.canvas, field.plot, {
      grab({ x, y }, touch) {
        const state = store.get(), [first, second] = handles(state), near = (touch ? 26 : 15) / field.unit();
        const far = ({ x: a, y: b }: Point) => Math.hypot(a - x, b - y);
        if (Math.min(far(first), far(second)) < near) return far(first) < far(second) ? { at: first, other: second, first: true } : { at: second, other: first };
        const turn = (state.angle * Math.PI) / 180;
        return Math.abs(x * Math.cos(turn) + y * Math.sin(turn) - state.shift) < near / 2 ? { at: { x: Math.cos(turn) * state.shift, y: Math.sin(turn) * state.shift } } : null;
      },
      from: ({ at }) => at,
      move({ other, first }, to) {
        const { side, angle } = store.get(), turn = (angle * Math.PI) / 180;
        if (!other) store.set({ shift: Math.max(-MOST, Math.min(MOST, to.x * Math.cos(turn) + to.y * Math.sin(turn))) });
        else if (Math.hypot(to.x - other.x, to.y - other.y) > 0.5) store.set(first ? through(to, other, side) : through(other, to, side));
      },
    }, signal);
    const minis = createMinis(), together = document.createElement("div");
    const points = createChoice(context, "points", { label: t("points"), options: ["3", "4"].map((value) => ({ value, text: value })) });
    const side = createChoice(context, "side", { label: t("side"), options: [{ value: "here", text: t("here") }, { value: "there", text: t("there") }] });
    const angle = createSlider(context, "angle", { label: t("angle"), min: 0, max: 175, step: 5, show: (value) => `${number(value, 0)}°` });
    const shift = createSlider(context, "shift", { label: t("shift"), min: -MOST, max: MOST, step: 0.2, show: (value) => number(value, 1) });
    together.className = "together";
    together.append(points.element, side.element);
    root.append(field.canvas, minis.element, together, angle.element, shift.element);
    return () => {
      const state = store.get(), colouring = colouringNow(state);
      // (The change is told at once, and this function called again.)
      if (!state.found.includes(colouring)) return void store.set({ found: [...state.found, colouring] });
      for (const control of [points, side, angle, shift]) control.update();
      minis.update(placesNow(state), allColourings(Number(state.points)).map((each) => ({ colouring: each, done: state.found.includes(each), now: each === colouring })));
      field.plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const state = store.get(), found = foundNow(state).length, all = 2 ** Number(state.points);
    const said = t("say", { colouring: inWords(colouringNow(state), locale), found, all });
    return found === all ? `${said} ${t("all")}` : found === 14 ? `${said} ${t("crossed")}` : said;
  },
  goals: { all: ({ found }) => found.filter(({ length }) => length === 3).length === 8 },
});
