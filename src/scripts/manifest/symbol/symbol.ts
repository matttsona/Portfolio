// The story page's symbol (StorySymbol.astro), drawn with the manifesto's own text: the client refits
// the build's reference grid to the symbol's box, composes it from nothing on arrival (then the line and
// "Leggi" rise in), keeps it alive on one gsap.ticker callback while the page is visible and motion is
// allowed, and opens a lens under the pointer (or the dragging finger) where the text reads in full.
// Under reduced motion it is drawn once, still; the lens stays, since the user moves it.
import type { Locale, ManifestId } from "../../../contents/manifest.config";
import type { PageFeature } from "../../page-features";
import { cssEaseOut, gsap, MOTION_OK, onLanguageChange } from "../motion";
import { renderSymbol } from "./render";
import { SHAPES } from "./shapes";

/** Seconds: the symbol composing itself, then the line and the link rising in. */
const REVEAL = 1.8;
const ENTER = 0.8;
/** The same, coming back from the text (data-arrival="back", manifest/passage.ts): whoever goes back is in a hurry. */
const REVEAL_BACK = 0.6;
const ENTER_BACK = 0.4;
/** Its first letters are there at once, among the last of the text. */
const FIRST_BACK = 0.22;
/** The lens's radius: a share of the symbol's shorter side, in cells, within bounds. */
const LENS_SHARE = 0.25;
const LENS_RADIUS = { min: 8, max: 20 };
/** Below this many rows a short screen takes a smaller type, down to MIN_FONT. */
const MIN_ROWS = 24;
const MIN_FONT = 7;
/** Viewports under these get the phone type and may go down to MIN_FONT. */
const PHONE_WIDTH = 640;
const SHORT_HEIGHT = 640;

/**
 * Ticker callbacks running across every mounted symbol, published on the root as data-symbol-tickers:
 * one while a symbol animates, never two (a leaked or doubled loop would show here).
 */
let tickers = 0;

interface Grid {
  cols: number;
  rows: number;
  cell: number; // width of a cell (px)
  line: number; // height of a cell (px)
  font: number;
  radius: number;
}

/** The picture in the hands of whoever takes its letters away (manifest/passage.ts); the symbol draws nothing by itself meanwhile. */
export interface SymbolHold {
  /** The picture on screen: its pre, in the type its cells are measured in. */
  readonly picture: HTMLElement;
  readonly cols: number;
  readonly cell: number;
  readonly line: number;
  readonly font: number;
  /** The whole picture as it stands: a letter or a space a cell, its rows one after the other. */
  letters(): string;
  /** The next frame, `seconds` later, without the letters that have gone. */
  draw(seconds: number, gone: (cell: number) => boolean): void;
  /** The symbol goes on, whole. */
  release(): void;
}

const holds = new WeakMap<HTMLElement, () => SymbolHold | null>();

/** Takes a mounted symbol over. Null: there is nothing to take. */
export const holdSymbol = (root: HTMLElement): SymbolHold | null => holds.get(root)?.() ?? null;

export function mountStorySymbol(root: HTMLElement): PageFeature {
  const shape = SHAPES[root.dataset.storySymbol as ManifestId];
  const area = root.querySelector<HTMLElement>("[data-symbol-area]");
  if (!shape || !area) return { root, destroy() {} };

  const lifecycle = new AbortController();
  const options = { signal: lifecycle.signal };
  const motion = matchMedia(MOTION_OK);
  const locales: Locale[] = ["it", "en"];
  const texts = new Map<Locale, string>();
  for (const locale of locales) {
    const json = root.querySelector(`script[data-symbol-text][data-locale="${locale}"]`)?.textContent;
    if (json) texts.set(locale, `${JSON.parse(json) as string} `);
  }
  const pre = (role: "image" | "lens", locale: Locale) => root.querySelector<HTMLElement>(`pre[data-symbol-${role}][data-locale="${locale}"]`);
  const locale = (): Locale => (document.documentElement.lang === "en" ? "en" : "it");
  const foot = Array.from(root.querySelectorAll<HTMLElement>("[data-story-line], [data-read-cta]"));

  const back = root.dataset.arrival === "back";
  const state = { reveal: motion.matches ? (back ? FIRST_BACK : 0) : 1 };
  let t = 0;
  let grid: Grid | null = null;
  let lens: { col: number; row: number } | null = null;
  let pressed = false;
  let ticking = false;
  let held = false;
  const publish = () => (root.dataset.symbolTickers = String(tickers));
  let pending = 0;
  let entrance: gsap.core.Timeline | null = null;
  const written = new WeakMap<HTMLElement, string>();
  const advances = new Map<number, number>();

  /** Width of one cell at `font` px, measured in the picture's own type (the image pre's mono, bold). */
  function advance(font: number): number {
    const known = advances.get(font);
    if (known) return known;
    const type = getComputedStyle(pre("image", "it") ?? pre("image", "en") ?? area!);
    const probe = document.createElement("span");
    probe.textContent = "0".repeat(100);
    Object.assign(probe.style, {
      position: "absolute",
      visibility: "hidden",
      whiteSpace: "pre",
      fontFamily: type.fontFamily,
      fontWeight: type.fontWeight,
      fontSize: `${font}px`,
      letterSpacing: "0",
      fontKerning: "none",
      fontVariantLigatures: "none",
    });
    area!.append(probe);
    const width = probe.getBoundingClientRect().width / 100;
    probe.remove();
    if (width > 0) advances.set(font, width);
    return width || font * 0.6;
  }

  /** The largest type that fits (10px, 9px on phones; short screens down to 7px), and the cells the box holds. */
  function fit(): boolean {
    const width = area!.clientWidth, height = area!.clientHeight;
    if (!width || !height) return false;
    let font = innerWidth < PHONE_WIDTH ? 9 : 10;
    const floor = innerHeight < SHORT_HEIGHT ? MIN_FONT : font;
    let next: Grid;
    for (;;) {
      const cell = advance(font), line = font + 1;
      const cols = Math.floor(width / cell), rows = Math.floor(height / line);
      const radius = Math.max(LENS_RADIUS.min, Math.min(LENS_RADIUS.max, Math.round(LENS_SHARE * Math.min(cols, (rows * line) / cell))));
      next = { cols, rows, cell, line, font, radius };
      if (rows >= MIN_ROWS || font <= floor) break;
      font--;
    }
    if (grid && next.cols === grid.cols && next.rows === grid.rows && next.font === grid.font && next.cell === grid.cell) return false;
    grid = next;
    area!.style.setProperty("--symbol-font", `${next.font}px`);
    area!.style.setProperty("--symbol-line", `${next.line}px`);
    return true;
  }

  function write(element: HTMLElement | null, value: string) {
    if (!element || written.get(element) === value) return;
    written.set(element, value);
    element.textContent = value;
  }

  const picture = (at: Grid, shown: Locale) => ({
    cols: at.cols,
    rows: at.rows,
    cellAspect: at.line / at.cell,
    shape: shape!,
    t,
    text: texts.get(shown) ?? texts.get("it") ?? "",
  });

  /** One frame, in the shown language's pres; nothing is written when nothing changed. */
  function draw(gone?: (cell: number) => boolean) {
    if (!grid || (held && !gone)) return;
    const shown = locale();
    const out = renderSymbol({ ...picture(grid, shown), reveal: state.reveal, lens: lens && { ...lens, radius: grid.radius }, gone });
    write(pre("image", shown), out.image);
    write(pre("lens", shown), lens ? out.lens : "");
  }

  /** A redraw on the next frame when the ticker is not running (reduced motion, or a lens move while paused). */
  function requestDraw() {
    if (ticking || pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      draw();
    });
  }

  function tick(_time: number, deltaTime: number) {
    // The entrance starts on the first frame drawn here: after a client swap GSAP's clock would
    // otherwise count the time the swap held the main thread as reveal already played.
    if (entrance?.paused()) entrance.play();
    t += Math.min(deltaTime, 100) / 1000;
    draw();
  }

  function wake() {
    if (ticking || held || !motion.matches || document.hidden || lifecycle.signal.aborted) return;
    cancelAnimationFrame(pending);
    pending = 0;
    gsap.ticker.add(tick);
    ticking = true;
    tickers++;
    publish();
  }
  function sleep() {
    if (!ticking) return;
    gsap.ticker.remove(tick);
    ticking = false;
    tickers--;
    publish();
  }

  const revealed = () => root.setAttribute("data-revealed", "");
  /** Everything shown at once: reduced motion turned on, or the keyboard reaching the line or the link. */
  function finishEntrance() {
    const playing = entrance;
    if (!playing) return;
    entrance = null;
    playing.progress(1).kill(); // its onComplete runs on the way
    gsap.set(foot, { clearProps: "opacity,transform" });
    state.reveal = 1;
    revealed();
    requestDraw();
  }

  // The lens: under a mouse or pen as it moves, under a finger while it drags. Cells are centred.
  const place = (event: PointerEvent) => {
    const box = pre("image", locale())?.getBoundingClientRect();
    if (!box || !grid) return;
    lens = { col: (event.clientX - box.left) / grid.cell - 0.5, row: (event.clientY - box.top) / grid.line - 0.5 };
    requestDraw();
  };
  const lift = () => {
    pressed = false;
    if (!lens) return;
    lens = null;
    requestDraw();
  };
  area.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch") return;
    pressed = true;
    place(event);
  }, options);
  area.addEventListener("pointermove", (event) => (event.pointerType !== "touch" || pressed) && place(event), options);
  area.addEventListener("pointerup", (event) => event.pointerType === "touch" && lift(), options);
  area.addEventListener("pointercancel", lift, options);
  area.addEventListener("pointerleave", lift, options);

  root.addEventListener("focusin", finishEntrance, options);
  document.addEventListener("visibilitychange", () => (document.hidden ? sleep() : wake()), options);
  motion.addEventListener("change", () => {
    if (motion.matches) return wake();
    sleep();
    finishEntrance();
    requestDraw();
  }, options);
  const stopLanguage = onLanguageChange(() => draw());
  const resize = new ResizeObserver(() => fit() && draw());
  resize.observe(area);
  // The cells were measured in whatever type was there; once the webfont is in, measure again.
  document.fonts?.ready.then(() => {
    if (lifecycle.signal.aborted) return;
    advances.clear();
    if (fit()) draw();
  });

  holds.set(root, () => {
    const shown = pre("image", locale());
    if (held || !grid || !shown) return null;
    const { cols, cell, line, font } = grid, at = grid;
    held = true;
    sleep();
    cancelAnimationFrame(pending);
    pending = 0;
    entrance?.pause();
    lens = null;
    return {
      picture: shown, cols, cell, line, font,
      letters: () => renderSymbol(picture(at, locale())).image.replaceAll("\n", ""),
      draw(seconds, gone) {
        t += seconds;
        draw(gone);
      },
      release() {
        held = false;
        if (lifecycle.signal.aborted) return;
        finishEntrance();
        draw();
        wake();
      },
    };
  });

  fit();
  if (motion.matches) {
    entrance = gsap.timeline({ paused: true, onComplete: () => (entrance = null) })
      .to(state, { reveal: 1, duration: back ? REVEAL_BACK : REVEAL, ease: back ? "power1.out" : "power1.inOut", onComplete: revealed })
      .fromTo(foot, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: back ? ENTER_BACK : ENTER, ease: cssEaseOut(), stagger: back ? 0.06 : 0.12, clearProps: "opacity,transform" });
  } else {
    revealed();
  }
  draw();
  root.setAttribute("data-symbol-live", "");
  wake();
  publish();

  return {
    root,
    destroy() {
      lifecycle.abort();
      holds.delete(root);
      sleep();
      cancelAnimationFrame(pending);
      entrance?.kill();
      entrance = null;
      resize.disconnect();
      stopLanguage();
      gsap.set(foot, { clearProps: "opacity,transform" });
      area.style.removeProperty("--symbol-font");
      area.style.removeProperty("--symbol-line");
      for (const name of ["data-symbol-live", "data-revealed", "data-symbol-tickers"]) root.removeAttribute(name);
    },
  };
}
