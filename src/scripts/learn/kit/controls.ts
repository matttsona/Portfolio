// The controls a demo is driven with: the bar under it (StepControls.astro), which moves its stepper, and
// sliders for its parameters.
import { t } from "@/i18n";
import { scrollerOf } from "@/scripts/manifest/motion";
import type { DemoContext } from "./demo";
import type { Locale } from "./format";
import type { Stepper } from "./stepper";

/** Wires a frame's control bar and its step count to the stepper; the function returned brings them up to date. */
export function bindControls(frame: HTMLElement, stepper: Stepper<unknown>, locale: Locale, signal: AbortSignal): () => void {
  const bar = frame.querySelector<HTMLElement>("[data-step-controls]");
  if (!bar) return () => {};
  const button = (name: string) => bar.querySelector<HTMLButtonElement>(`[data-step="${name}"]`)!;
  const play = button("play"), back = button("back"), next = button("next"), restart = button("restart");
  const speeds = [...bar.querySelectorAll<HTMLButtonElement>("[data-speed]")];
  const count = frame.querySelector<HTMLElement>("[data-step-count]")!;
  const options = { signal };
  const act: [HTMLButtonElement, () => void][] = [
    [play, () => (stepper.playing ? stepper.pause() : stepper.play())],
    [back, stepper.back],
    [next, stepper.next],
    [restart, stepper.restart],
    ...speeds.map((el): [HTMLButtonElement, () => void] => [el, () => void (stepper.speed = Number(el.dataset.speed))]),
  ];
  // (At an end a button turns itself down but keeps the focus: aria-disabled, not disabled.)
  for (const [el, run] of act) {
    el.disabled = false;
    el.addEventListener("click", () => el.getAttribute("aria-disabled") !== "true" && run(), options);
  }
  frame.addEventListener("keydown", (event) => {
    if ((event.key !== "ArrowLeft" && event.key !== "ArrowRight") || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    // A slider or a field keeps its own arrows.
    if (event.target instanceof Element && event.target.closest("input, select, textarea")) return;
    event.preventDefault();
    if (event.key === "ArrowLeft") stepper.back();
    else stepper.next();
  }, options);
  // The bar is at the foot of the view as soon as the demo is: reached with Tab from above, the drawing may still be
  // under it. It is brought up, as far as its own top allows.
  bar.addEventListener("focusin", ({ target }) => {
    const scroller = scrollerOf(frame), stage = frame.querySelector<HTMLElement>("[data-demo-stage]")!;
    if (!scroller || !(target instanceof Element && target.matches(":focus-visible"))) return;
    // (After the browser's own scroll to the focus.)
    requestAnimationFrame(() => {
      const { top, bottom } = stage.getBoundingClientRect(), view = scroller.getBoundingClientRect();
      // (Where the bar will be: while the top of the demo is still under the foot of the view, so is the bar.)
      const under = bottom - (view.bottom - frame.querySelector<HTMLElement>("[data-step-bar]")!.offsetHeight);
      const room = top - view.top;
      if (under > 0 && room > 0) scroller.scrollTop += Math.min(under, room);
    });
  }, options);
  signal.addEventListener("abort", () => act.forEach(([el]) => (el.disabled = true)), { once: true });

  return () => {
    const { index, total, playing, done, capped, speed } = stepper;
    const label = t(playing ? "learnKit.pause" : "learnKit.play", locale);
    bar.toggleAttribute("data-playing", playing);
    play.querySelector("[data-step-label]")!.textContent = label;
    back.setAttribute("aria-disabled", String(index === 0));
    restart.setAttribute("aria-disabled", String(index === 0 && !playing));
    next.setAttribute("aria-disabled", String(done));
    for (const el of speeds) el.setAttribute("aria-pressed", String(Number(el.dataset.speed) === speed));
    count.textContent = `${t("learnKit.step", locale)} ${index + 1}${total === undefined ? "" : ` / ${total}`}${capped ? ` (${t("learnKit.capped", locale)})` : ""}`;
  };
}

type TextKey<T> = { [K in keyof T]: T[K] extends string ? K : never }[keyof T];
type NumberKey<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];

/** A labelled slider on a number of the store. `show`: what is written beside it, when the number is only a notch. Returns the element and what brings it up to date. */
export function createSlider<T extends object, S, K extends string>(
  context: DemoContext<T, S, K>,
  key: NumberKey<T> & string,
  { label, min, max, step = 1, symbol, show = (value) => context.number(value) }: { label: string; min: number; max: number; step?: number; symbol?: string; show?(value: number): string },
): { element: HTMLElement; update(): void } {
  const element = document.createElement("label");
  const name = document.createElement("span"), input = document.createElement("input"), value = document.createElement("output");
  element.className = "demo-slider";
  name.textContent = label;
  if (symbol) name.dataset.symbol = symbol;
  Object.assign(input, { type: "range", min: String(min), max: String(max), step: String(step) });
  element.append(name, input, value);
  input.addEventListener("input", () => context.store.set({ [key]: input.valueAsNumber } as unknown as Partial<T>), { signal: context.signal });
  return {
    element,
    update() {
      const now = context.store.get()[key] as number;
      if (input.valueAsNumber !== now) input.value = String(now);
      value.textContent = show(now);
      input.setAttribute("aria-valuetext", show(now));
    },
  };
}

/** One of a few values for a key of the store: radio buttons side by side. Returns the element and its update. */
export function createChoice<T extends object, S, K extends string>(
  context: DemoContext<T, S, K>,
  key: TextKey<T> & string,
  { label, options }: { label: string; options: { value: string; text: string }[] },
): { element: HTMLElement; update(): void } {
  const element = document.createElement("fieldset"), legend = document.createElement("legend"), row = document.createElement("div");
  element.className = "demo-choice";
  legend.textContent = label;
  const inputs = options.map(({ value, text }) => {
    const option = document.createElement("label"), input = document.createElement("input"), name = document.createElement("span");
    Object.assign(input, { type: "radio", name: `${key}-${choices}`, value });
    name.textContent = text;
    option.append(input, name);
    row.append(option);
    input.addEventListener("change", () => context.store.set({ [key]: value } as unknown as Partial<T>), { signal: context.signal });
    return input;
  });
  choices++;
  element.append(legend, row);
  return {
    element,
    update() {
      const now = context.store.get()[key] as string;
      for (const input of inputs) input.checked = input.value === now;
    },
  };
}
/** Each group of radio buttons has a name of its own in the page. */
let choices = 0;
