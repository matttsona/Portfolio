// The demos of a lesson page: what a demo is (defineDemo), and the page feature that loads each one when the
// reader comes near it, draws it in the language on screen and takes everything away with the page.
//
// Both languages of a lesson are in the page, so a demo has two frames and one session (its numbers, its step):
// only the visible frame is drawn, and the other language goes on from the same place.
import { gsap } from "gsap";
import { t as message } from "@/i18n";
import type { PageFeature } from "@/scripts/page-features";
import { cssEaseOut, onLanguageChange, scrollerOf } from "@/scripts/manifest/motion";
import { bindControls } from "./controls";
import { bindExercises } from "./exercise";
import { fill, formatNumber, type Locale, type Values } from "./format";
import { loadDemo } from "./lookup";
import { bindPanel, endPanel } from "./panel";
import { createSession, type Session, type Steps } from "./session";
import type { Stepper } from "./stepper";
import type { Store } from "./store";
import { createSymbols, type Symbols } from "./symbols";

export interface DemoContext<T extends object, S, K extends string = string> {
  readonly store: Store<T>;
  /** The steps of the algorithm; its `current` is what to draw. */
  readonly stepper: Stepper<S>;
  readonly locale: Locale;
  /** A text of the demo, with its {places} filled; {=place} for the result of a calculation. */
  t(key: K, values?: Values): string;
  /** A number in the reader's language. */
  number(value: number, digits?: number): string;
  readonly reducedMotion: boolean;
  /** The symbol of the formula lit now: a plot follows it by itself. */
  readonly symbols: Symbols;
  /**
   * For what comes after the sentence: a table, the written comparisons. In `root` goes what changes at each step and
   * is to be seen with the controls.
   */
  readonly more: HTMLElement;
  /** The px between the top of the page and the control bar at its foot: a drawing no taller is seen whole. */
  room(): number;
  /** Draws from 0 to 1, in less time than a step takes; at once, at 1, with reduced motion. A new one replaces the last. */
  glide(draw: (progress: number) => void): void;
  /** Aborted when the drawing goes: give it to every listener. */
  readonly signal: AbortSignal;
}

export interface DemoDefinition<T extends object, S, K extends string> {
  /** What the reader finds, and gets back with "reset". */
  initial: T;
  /** Can the demo take this state? For limits that depend on another value; what it refuses, the reader is told. */
  accepts?(state: Readonly<T>): boolean;
  text: Record<Locale, Record<K, string>>;
  /** The algorithm to walk through. Without it the demo is only something to try by hand. */
  steps?: Steps<T, S>;
  /**
   * Builds the drawing in `root` and returns what brings it up to date: called now, and at every change of the store
   * or the step. A glide still under way has been stopped by then: it must draw the present state, or glide to it.
   */
  mount(root: HTMLElement, context: DemoContext<T, S, K>): () => void;
  /** The sentence of this step (or of this state), with its numbers. */
  say(context: DemoContext<T, S, K>): string;
  /** What the "goal" exercises ask for. */
  goals?: Record<string, (state: Readonly<T>) => boolean>;
}

// (Each demo has its own types; out here they are all the same.)
export type AnyDemo = DemoDefinition<any, any, any>;

export function defineDemo<T extends object, S, K extends string>(demo: DemoDefinition<T, S, K>): DemoDefinition<T, S, K> {
  return demo;
}

interface Open {
  demo: AnyDemo;
  session: Session<any, any>;
}

/** The sentence is read out once the reader's hand has stopped (ms). */
const HUSH = 400;

const localeNow = (): Locale => (document.documentElement.lang === "en" ? "en" : "it");
const isShown = (el: HTMLElement) => (el.closest<HTMLElement>("[data-locale]")?.dataset.locale ?? localeNow()) === localeNow();

/** Mounts the demos, code panels, formulas and exercises inside `root` ([data-learn]). */
export function mountLearnDemos(root: HTMLElement): PageFeature {
  const life = new AbortController();
  const { signal } = life;
  const symbols = createSymbols(root, signal);
  const frames = [...root.querySelectorAll<HTMLElement>("[data-demo]")];
  const panels = [...root.querySelectorAll<HTMLElement>("[data-code-of]")];
  const opening = new Map<string, Promise<Open>>();
  const opened = new Map<string, Open>();
  const failed = new Set<string>();
  /** The frames drawn now, and what takes each away. */
  const drawn = new Map<HTMLElement, () => void>();
  const inView = new Set<HTMLElement>();
  /** Coming near, or already there: to be drawn as soon as its language and its module are. */
  const near = new Set<string>();

  /** The demo is over, in both languages; its description and the rest of the page stay. */
  function fail(id: string, error: unknown): void {
    if (failed.has(id) || signal.aborted) return;
    failed.add(id);
    console.error(`Demo ${id}:`, error);
    opened.get(id)?.session.destroy();
    for (const frame of frames) {
      if (frame.dataset.demo !== id) continue;
      drawn.get(frame)?.();
      frame.dataset.failed = "";
      frame.querySelector<HTMLElement>("[data-demo-problem]")!.hidden = false;
    }
    for (const panel of panels) if (panel.dataset.codeOf === id) endPanel(panel);
  }
  function open(id: string): Promise<Open> {
    let known = opening.get(id);
    if (!known) {
      known = loadDemo(id).then((demo) => {
        signal.throwIfAborted();
        const session = createSession(demo, (error) => fail(id, error));
        const entry = { demo, session };
        opened.set(id, entry);
        signal.addEventListener("abort", session.destroy, { once: true });
        for (const panel of panels) {
          if (panel.dataset.codeOf !== id || failed.has(id)) continue;
          try {
            bindPanel(panel, session, signal);
          } catch (error) {
            console.error(`Demo ${id}:`, error);
            endPanel(panel);
          }
        }
        return entry;
      });
      known.catch((error) => fail(id, error));
      opening.set(id, known);
    }
    return known;
  }
  /** Draws the frame of a demo that is open, if it is the one on screen. */
  function draw(id: string): void {
    const entry = opened.get(id);
    if (!entry || failed.has(id)) return;
    for (const frame of frames) {
      if (frame.dataset.demo !== id || !isShown(frame) || drawn.has(frame)) continue;
      drawn.set(frame, () => {});
      try {
        const twins = frames.filter((other) => other !== frame && other.dataset.demo === id);
        mountFrame(frame, twins, entry, symbols, (error) => fail(id, error), (stop) => drawn.set(frame, () => {
          drawn.delete(frame);
          stop();
        }));
      } catch (error) {
        fail(id, error);
      }
    }
  }
  function come(id: string): void {
    near.add(id);
    open(id).then(() => draw(id), () => {});
  }

  const scroller = scrollerOf(root);
  const approach = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const { demo, codeOf } = (target as HTMLElement).dataset;
      if (isIntersecting) come((demo ?? codeOf)!);
    }
  }, { root: scroller, rootMargin: "50% 0px" });
  for (const el of [...frames, ...panels]) approach.observe(el);

  // Playing stops when nobody can see it: out of view, another tab, About open over the page.
  const restAll = () => opened.forEach(({ session }) => session.stepper.pause());
  const view = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const frame = target as HTMLElement;
      if (isIntersecting) inView.add(frame);
      else inView.delete(frame);
    }
    for (const [id, { session }] of opened) if (!frames.some((frame) => frame.dataset.demo === id && inView.has(frame))) session.stepper.pause();
  });
  for (const frame of frames) view.observe(frame);
  document.addEventListener("visibilitychange", () => document.hidden && restAll(), { signal });
  const covered = new MutationObserver(restAll);
  const main = root.closest("main");
  if (main) covered.observe(main, { attributes: true, attributeFilter: ["inert"] });

  const stopLanguage = onLanguageChange(() => {
    for (const stop of [...drawn.values()]) stop();
    for (const id of near) draw(id);
  });
  bindExercises(root, async (id, goal) => {
    const { demo, session } = await open(id);
    if (failed.has(id)) throw new Error(`Demo ${id} is over`);
    const test = demo.goals?.[goal];
    if (!test) throw new Error(`Demo ${id} has no goal "${goal}"`);
    return { reached: test(session.store.get()), onChange: session.store.subscribe };
  }, console.error, signal);

  return {
    root,
    destroy() {
      approach.disconnect();
      view.disconnect();
      covered.disconnect();
      stopLanguage();
      for (const stop of [...drawn.values()]) stop();
      life.abort();
    },
  };
}

function mountFrame(
  frame: HTMLElement, twins: HTMLElement[], { demo, session }: Open, symbols: Symbols,
  onError: (error: unknown) => void, own: (stop: () => void) => void,
): void {
  const part = (name: string) => frame.querySelector<HTMLElement>(`[data-demo-${name}]`)!;
  const stage = part("stage"), sentence = part("say"), more = part("more"), voice = part("voice");
  const bar = frame.querySelector<HTMLElement>("[data-step-bar]"), scroller = scrollerOf(frame);
  const life = new AbortController();
  const { signal } = life;
  const { store, stepper } = session;
  const locale = localeNow();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let gliding: gsap.core.Tween | undefined;
  let hush: ReturnType<typeof setTimeout> | undefined;
  /** Errors in a drawing, whenever they come, end the demo and nothing else. */
  const safely = (work: () => void) => {
    try {
      if (!signal.aborted) work();
    } catch (error) {
      onError(error);
    }
  };
  // The other language's frame is as tall as this one while it waits: at the switch nothing moves.
  const sizes = new ResizeObserver(() => {
    for (const twin of twins) {
      twin.querySelector<HTMLElement>("[data-demo-stage]")!.style.minHeight = `${stage.offsetHeight}px`;
      twin.querySelector<HTMLElement>("[data-demo-more]")!.style.minHeight = `${more.offsetHeight}px`;
    }
  });

  own(() => {
    life.abort();
    sizes.disconnect();
    gliding?.kill();
    clearTimeout(hush);
    stage.replaceChildren();
    more.replaceChildren();
    sentence.textContent = voice.textContent = "";
    delete frame.dataset.ready;
  });

  const context: DemoContext<object, unknown> = {
    store, stepper, locale, symbols, signal, more,
    // (2 px less: the bar's line, and positions that are not whole.)
    room: () => (scroller?.clientHeight ?? innerHeight) - (bar?.offsetHeight ?? 0) - 2,
    t: (key, values = {}) => fill(demo.text[locale][key], values, locale),
    number: (value, digits) => formatNumber(value, locale, digits),
    get reducedMotion() { return calm.matches; },
    glide(draw) {
      gliding?.kill();
      if (calm.matches) return draw(1);
      const at = { progress: 0 };
      draw(0);
      gliding = gsap.to(at, { progress: 1, duration: Math.min(350, stepper.pace * 0.6) / 1000, ease: cssEaseOut(), onUpdate: () => safely(() => draw(at.progress)) });
    },
  };
  calm.addEventListener("change", () => calm.matches && gliding?.progress(1), { signal });

  const update = demo.mount(stage, context);
  const updateControls = bindControls(frame, stepper, locale, signal);
  const refresh = () => {
    // (It was going to the old numbers.)
    gliding?.kill();
    update();
    sentence.textContent = demo.say(context);
    updateControls();
  };
  refresh();
  frame.dataset.ready = "";
  for (const part of [stage, more]) {
    part.style.removeProperty("min-height");
    sizes.observe(part);
  }
  const stop = session.subscribe(() => safely(() => {
    refresh();
    // Read out when the reader has moved it, never while it plays.
    clearTimeout(hush);
    if (stepper.playing) voice.textContent = "";
    else hush = setTimeout(() => (voice.textContent = sentence.textContent), HUSH);
  }));
  signal.addEventListener("abort", stop, { once: true });
}
