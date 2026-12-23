// The curve of the error, and where a stopping rule ends the descent: when a step takes away too little.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { descend, errorOf, x, y } from "../../model";
import { beside, createHistory, share, writer } from "../../view";

const MOST = 60;
interface State {
  rate: number;
  least: string;
}
/** The error after each step, up to the one that takes away less than `least`; `gain`, what the last one took. */
function descent({ rate, least }: Readonly<State>): { errors: number[]; gain: number; stopped: boolean } {
  const errors: number[] = [];
  for (const line of descend(x, y, 0, 0, rate, MOST)) {
    errors.push(errorOf(x, y, line));
    const gain = errors.at(-2)! - errors.at(-1)!;
    if (gain < Number(least)) return { errors, gain, stopped: true };
  }
  return { errors, gain: errors.at(-2)! - errors.at(-1)!, stopped: false };
}

export default defineDemo({
  initial: { rate: 0.05, least: "0.001" },
  text: {
    it: {
      rate: "Tasso", least: "Fermati se un passo toglie meno di", error: "errore", step: "passo",
      stop: "Si ferma al passo {n}: l’ultimo passo ha tolto {gain}. Errore {error}, il fondo è 33,2.",
      late: "Dopo {n} passi non si è ancora fermata. Errore {error}, il fondo è 33,2.",
      up: "Si ferma al passo {n}: l’errore è salito a {error}. Il tasso è troppo grande.",
    },
    en: {
      rate: "Rate", least: "Stop if a step takes away less than", error: "error", step: "step",
      stop: "It stops at step {n}: the last step took away {gain}. Error {error}, the bottom is 33.2.",
      late: "After {n} steps it has not stopped yet. Error {error}, the bottom is 33.2.",
      up: "It stops at step {n}: the error has gone up to {error}. The rate is too large.",
    },
  },
  mount(root, context) {
    const { store, t: text, number } = context;
    let now = descent(store.get());
    const history = createHistory(context, {
      height: () => share(context, 300, 1, 190, 380), label: text("error"), floor: 33.2, max: 2500, x: { min: 0, max: MOST, step: 10, label: text("step") },
      points: () => now.errors.map((y, x) => ({ x, y })), until: () => (now.stopped ? now.errors.length - 1 : undefined),
    });
    const rate = createSlider(context, "rate", { label: text("rate"), min: 0.01, max: 0.17, step: 0.01 });
    const least = createChoice(context, "least", { label: text("least"), options: ["10", "0.1", "0.001"].map((value) => ({ value, text: number(Number(value), 3) })) });
    root.append(history.canvas, beside("knobs", rate.element, least.element));
    return () => {
      now = descent(store.get());
      history.plot.redraw();
      rate.update();
      least.update();
    };
  },
  say({ store, t: text, locale }) {
    const { errors, gain, stopped } = descent(store.get()), write = writer(locale), values = { n: errors.length - 1, error: write.plain(errors.at(-1)!, 3), gain: write.plain(gain, 3) };
    return text(!stopped ? "late" : gain < 0 ? "up" : "stop", values);
  },
});
