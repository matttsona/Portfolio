// The inputs in a code panel (CodePanel.astro), tied to the demo's store: what is typed here moves the drawing,
// and what moves there is written here.
import type { Session } from "./session";
import { parseList, parseNumber } from "./format";

type State = Record<string, unknown>;
/** As the code writes it. */
const written = (value: unknown) => (Array.isArray(value) ? value.join(", ") : String(value));
const same = (a: unknown, b: unknown) => written(a) === written(b);

/** The panel stays as code to read: its inputs move nothing, and it says so. */
export function endPanel(panel: HTMLElement): void {
  for (const el of panel.querySelectorAll<HTMLInputElement | HTMLButtonElement>("input, button")) el.disabled = true;
  for (const el of panel.querySelectorAll<HTMLElement>("[data-problem]")) el.hidden = true;
  panel.querySelector<HTMLElement>("[data-panel-dead]")?.removeAttribute("hidden");
}

/** Throws if the values in the code are not the ones the demo starts from: this is not the code it runs. */
export function bindPanel(panel: HTMLElement, { store, subscribe }: Session<State, unknown>, signal: AbortSignal): void {
  const inputs = [...panel.querySelectorAll<HTMLInputElement>("input[data-param]")];
  const problem = panel.querySelector<HTMLElement>("[data-panel-problem]");
  const reset = panel.querySelector<HTMLButtonElement>("[data-panel-reset]");
  const options = { signal };

  /** The value typed, or null if this parameter cannot take it. */
  function read(input: HTMLInputElement, text = input.value): number | number[] | null {
    const { list, min, max, whole, least, most } = input.dataset;
    const value = list === undefined ? parseNumber(text) : parseList(text);
    if (value === null) return null;
    const values = Array.isArray(value) ? value : [value];
    const fits = values.every((n) => (min === undefined || n >= Number(min)) && (max === undefined || n <= Number(max)) && (whole === undefined || Number.isInteger(n)));
    return fits && (!Array.isArray(value) || (value.length >= Number(least ?? 1) && value.length <= Number(most ?? 200))) ? value : null;
  }
  for (const input of inputs) {
    const { param } = input.dataset, value = read(input, input.defaultValue), first = store.get()[param!];
    if (!same(value, first)) throw new Error(`Code panel: "${param}" is ${input.defaultValue} in the code and ${written(first)} in the demo`);
  }
  const refused = (input: HTMLInputElement) => store.refused.includes(input.dataset.param!);
  const fit = (input: HTMLInputElement) => input.style.setProperty("--chars", String(Math.max(1, input.value.length)));
  function judge(): void {
    let bad: HTMLInputElement | undefined;
    for (const input of inputs) {
      const value = read(input);
      input.setAttribute("aria-invalid", String(value === null || !same(value, store.get()[input.dataset.param!])));
      // (Refused, the hint stays when the field is left: it says why the old value is back.)
      if (value === null || refused(input)) bad ??= input;
    }
    if (problem) {
      problem.querySelectorAll<HTMLElement>("[data-problem]").forEach((el) => (el.hidden = el.dataset.problem !== bad?.dataset.param));
    }
  }
  function show(): void {
    const state = store.get();
    for (const input of inputs) {
      const value = state[input.dataset.param!];
      // (Not under the reader's fingers, unless the number has come from elsewhere.)
      if (!same(read(input), value) && !(refused(input) && input === document.activeElement)) input.value = written(value);
      fit(input);
    }
    judge();
  }
  // The hint goes once the press that leaves the field is over: gone at once, the page would move under the finger, and
  // what is being pressed (an exercise's button) would miss its click.
  let pressed = false;
  const release = () => {
    if (!pressed) return;
    pressed = false;
    setTimeout(() => !signal.aborted && judge());
  };
  window.addEventListener("pointerdown", () => (pressed = true), { signal, capture: true });
  for (const end of ["pointerup", "pointercancel"]) window.addEventListener(end, release, { signal, capture: true });
  for (const input of inputs) {
    input.disabled = false;
    input.addEventListener("input", () => {
      fit(input);
      const value = read(input);
      if (value !== null && !same(value, store.get()[input.dataset.param!])) store.set({ [input.dataset.param!]: value });
      judge();
    }, options);
    // Left, it holds what the algorithm is running on.
    input.addEventListener("change", () => {
      input.value = written(store.get()[input.dataset.param!]);
      fit(input);
      if (!pressed) judge();
    }, options);
  }
  if (reset) {
    reset.disabled = false;
    reset.addEventListener("click", () => {
      store.reset();
      show();
    }, options);
  }
  signal.addEventListener("abort", subscribe(show), { once: true });
  show();
}
