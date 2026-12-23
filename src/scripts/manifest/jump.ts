// Jumps inside a scrolled page: the contents and the other in-page links (navigation-anchors.ts), the
// rail's ticks and its track (scroll-rail.ts), back to top (back-to-top.ts).
//
// - Short, up to two views: the page scrolls there, in 0.4–0.6 s.
// - Long: scrolling tens of views in half a second is a blur (back to top was one, and looked like a cut:
//   from the middle of a manifesto its first frame moved thirteen views). Instead the text sets off the way
//   of the jump and dithers out; the page moves while nothing shows; the text it lands on dithers in, still
//   moving the same way, and its title comes together letter by letter. Down, everything goes up, and the reverse.
//   Only the text goes: the contents, the rail, the navbar and the grain stay.
// - The reader can always take over: the wheel, a key, a touch or another jump stop it where it is.
// - Under reduced motion, and for whatever is not a jump (a load at #n, back and forward), there is none.
//
// While one runs, jumpOf() says where it is going and where it has got to on the whole way, which the
// scroll position cannot: the rail's thumb slides along, the contents mark the destination at once.
import { PaperCover, type Sweep } from "../paper-cover";
import { glideTo, restScroll } from "../smooth-scroll";
import type { PageFeature } from "../page-features";
import { holdHeading, raiseHeading, showHeading } from "./heading-reveal";
import { cssEaseOut, gsap } from "./motion";

/** Up to this many views the page scrolls all the way. */
const SHORT = 2;
/** Seconds: the scroll of a short jump, from the nearest to the farthest. */
const GLIDE = [0.4, 0.6] as const;
/** Seconds: the text going, the bare paper (the new text is painted under it), the text coming. */
const OUT = 0.28, BARE = 0.04, IN = 0.48;
/** Seconds: the title it lands on, at the top, starts to rise this long after the text begins to come: up, the paper uncovers it first; down, last. */
const TITLE = { up: 0.04, down: 0.2 } as const;
/** Seconds: the paper lifted when the reader takes over. */
const LIFT = 0.14;
/** How far the text moves while it goes, and while it comes: a share of the view, and at most this (px). */
const DRIFT = 0.16, DRIFT_MAX = 130;
/** The dithered band, as a share of the text's height: wide, more a dissolve with a direction than a wipe. */
const BAND = 0.7;

export interface JumpState {
  /** The scroll offset it goes to. */
  readonly to: number;
  /** The scroll offset it would be at, had it scrolled all the way: for the rail. */
  readonly at: number;
  /** The title it lands on, which it raises itself. */
  readonly heading?: HTMLElement | null;
}

export interface JumpOptions {
  /** Where it starts, when the scroll has been moved already (an anchor's own jump). Default: where the page is. */
  from?: number;
  /** The heading it lands on, which rises after a long jump. */
  heading?: HTMLElement | null;
  /** It arrived (not when the reader took over). */
  landed?: () => void;
}

interface Jump {
  /** The way there, measured again if the layout changes meanwhile. */
  target: () => number;
  options: JumpOptions;
  state: { to: number; at: number; heading?: HTMLElement | null };
  stop: () => void;
}

/** The paper over the text: 0 none, 1 all of it, 2 none again; and the way it sweeps (1: from the bottom up). */
interface Sheet {
  cover: PaperCover;
  phase: number;
  sweep: Sweep;
}

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const jumps = new Map<HTMLElement, Jump>();
const sheets = new Map<HTMLElement, Sheet>();
const lifts = new Map<HTMLElement, gsap.core.Tween>();
const watchers = new Map<HTMLElement, Set<() => void>>();

/** The jump running in a scroller, if any. */
export function jumpOf(scroller: HTMLElement): JumpState | undefined {
  return jumps.get(scroller)?.state;
}

/** Calls back whenever jumpOf() changes, the end included. Returns the way to stop. */
export function onJump(scroller: HTMLElement, callback: () => void): () => void {
  let set = watchers.get(scroller);
  if (!set) watchers.set(scroller, (set = new Set()));
  set.add(callback);
  return () => {
    set.delete(callback);
    if (!set.size) watchers.delete(scroller);
  };
}
const tell = (scroller: HTMLElement) => watchers.get(scroller)?.forEach((callback) => callback());

const limitOf = (scroller: HTMLElement) => Math.max(0, scroller.scrollHeight - scroller.clientHeight);

/** The scroll offset that puts an element's top at the scroller's, as an anchor does. */
export function offsetOf(scroller: HTMLElement, element: Element): number {
  const top = element.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
  return Math.max(0, Math.min(limitOf(scroller), top - (parseFloat(getComputedStyle(element).scrollMarginTop) || 0)));
}

/** The element a URL's fragment names, if any: what is typed after the # may not even be decodable. */
export function fragmentTarget(hash: string): HTMLElement | null {
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null;
  }
}

/** The first heading on screen in an element: the title a jump lands on. */
export function titleOf(root: Element): HTMLElement | null {
  return Array.from(root.querySelectorAll<HTMLElement>("h1, h2")).find((el) => el.getClientRects().length > 0) ?? null;
}

/** Goes to an offset of the scroller. `target` may be asked again: the layout can change on the way. */
export function jumpTo(scroller: HTMLElement, target: () => number, options: JumpOptions = {}): void {
  forget(scroller);
  restScroll(scroller);
  const to = target(), from = options.from ?? scroller.scrollTop, way = to - from;
  if (reduced.matches || Math.abs(way) < 1) {
    dropSheet(scroller);
    scroller.scrollTop = to;
    options.landed?.();
    return;
  }
  scroller.scrollTop = from;
  const jump: Jump = { target, options, state: { to, at: from }, stop: () => {} };
  jumps.set(scroller, jump);
  const view = scroller.clientHeight;
  // Over a text that is already going, a jump is always a long one.
  if (Math.abs(way) <= SHORT * view && !sheets.has(scroller)) glide(scroller, jump, Math.abs(way) / (SHORT * view));
  else leap(scroller, jump, from, way > 0 ? 1 : -1);
  tell(scroller);
}

function glide(scroller: HTMLElement, jump: Jump, share: number): void {
  const follow = () => {
    jump.state.at = scroller.scrollTop;
    tell(scroller);
  };
  scroller.addEventListener("scroll", follow, { passive: true });
  const halt = glideTo(scroller, jump.state.to, GLIDE[0] + (GLIDE[1] - GLIDE[0]) * share, gsap.parseEase("power2.inOut"), () => {
    scroller.removeEventListener("scroll", follow);
    land(scroller, jump);
  }, () => jumps.get(scroller) === jump && cancelJump(scroller));
  jump.stop = () => {
    scroller.removeEventListener("scroll", follow);
    halt();
  };
}

function leap(scroller: HTMLElement, jump: Jump, from: number, way: 1 | -1): void {
  const { state, options } = jump;
  const drift = way * Math.min(DRIFT_MAX, DRIFT * scroller.clientHeight);
  const clamp = (top: number) => Math.max(0, Math.min(limitOf(scroller), top));
  const move = { top: from };
  const scroll = () => (scroller.scrollTop = move.top);
  const sheet = sheetOver(scroller, way);
  const title = (state.heading = options.heading);
  // Interrupted on its way in, the last jump's paper goes back the way it came; half gone, it needs less time.
  const out = OUT * (1 - sheet.phase);
  const timeline = gsap.timeline({ onComplete: () => land(scroller, jump) });
  timeline
    .to(move, { top: clamp(from + drift), duration: out, ease: "power1.in", onUpdate: scroll }, 0)
    .to(sheet, { phase: 1, duration: out, ease: "power1.in", onUpdate: () => lay(scroller, sheet) }, 0)
    .to(state, { at: state.to, duration: out + BARE + IN * 0.8, ease: "power2.inOut", onUpdate: () => tell(scroller) }, 0)
    .add(() => {
      // Nothing shows: the page moves, short of the landing by as much as it will still travel.
      sheet.sweep = way;
      sheet.phase = 1;
      move.top = clamp(state.to - drift);
      scroll();
      if (title) holdHeading(title);
    }, out)
    .to(move, { top: state.to, duration: IN, ease: cssEaseOut(), onUpdate: scroll }, out + BARE)
    .to(sheet, { phase: 2, duration: IN, ease: "power1.out", onUpdate: () => lay(scroller, sheet) }, out + BARE)
    .add(() => title && raiseHeading(title), out + BARE + (way > 0 ? TITLE.down : TITLE.up));
  jump.stop = () => {
    timeline.kill();
    if (title) showHeading(title);
  };
}

/** Arrived: the exact place, whatever changed on the way. The title may still be rising. */
function land(scroller: HTMLElement, jump: Jump): void {
  if (jumps.get(scroller) !== jump) return;
  jumps.delete(scroller);
  scroller.scrollTop = jump.target();
  dropSheet(scroller);
  jump.options.landed?.();
  tell(scroller);
}

/** Stops the jump running, leaving the page and the paper as they are. */
function forget(scroller: HTMLElement): void {
  lifts.get(scroller)?.kill();
  lifts.delete(scroller);
  const jump = jumps.get(scroller);
  if (!jump) return;
  jumps.delete(scroller);
  jump.stop();
}

/** The reader takes over: the page stays where it is, and the paper lifts. */
export function cancelJump(scroller: HTMLElement): void {
  if (!jumps.has(scroller)) return;
  forget(scroller);
  tell(scroller);
  const sheet = sheets.get(scroller);
  if (!sheet) return;
  lifts.set(scroller, gsap.to(sheet, {
    phase: sheet.phase < 1 ? 0 : 2, duration: LIFT, ease: "none",
    onUpdate: () => lay(scroller, sheet),
    onComplete: () => {
      lifts.delete(scroller);
      dropSheet(scroller);
    },
  }));
}

/** The page comes to rest, a jump where it was going: it is about to change, or to be covered (a language switch, About, a resize). */
export function settlePage(): void {
  const page = document.querySelector<HTMLElement>("[data-page-scroller]");
  if (page) restScroll(page);
  for (const [scroller, jump] of [...jumps]) {
    forget(scroller);
    dropSheet(scroller);
    scroller.scrollTop = jump.target();
    jump.options.landed?.();
    tell(scroller);
  }
}

// ---- The paper over the text ----

function sheetOver(scroller: HTMLElement, way: 1 | -1): Sheet {
  let sheet = sheets.get(scroller);
  if (!sheet) {
    sheet = { cover: new PaperCover("jump-cover"), phase: 0, sweep: way };
    (scroller.querySelector("[data-reading]") ?? scroller).append(sheet.cover.element);
    sheets.set(scroller, sheet);
  } else if (sheet.phase > 1) {
    // Half uncovered one way is half covered the other: the same paper, going back.
    sheet.phase = 2 - sheet.phase;
    sheet.sweep = sheet.sweep === 1 ? -1 : 1;
  }
  lay(scroller, sheet);
  return sheet;
}

/**
 * The paper at its phase, over the text's column. The front crosses it from one end to the other: with sweep
 * 1 from the bottom up, covering first, then uncovering.
 */
function lay(scroller: HTMLElement, { cover, phase, sweep }: Sheet): void {
  const view = scroller.getBoundingClientRect(), toc = scroller.querySelector<HTMLElement>("nav.toc");
  // Beside the contents, or on a narrow screen (where they are part of the page) over all of it.
  const beside = toc && getComputedStyle(toc).position === "sticky";
  const left = beside ? toc.getBoundingClientRect().right : view.left, { right, top } = view;
  // (On a phone the scroller's last pixel is the line over the band of "back to top".)
  const bottom = view.bottom < innerHeight - 1 ? view.bottom - 1 : view.bottom;
  cover.sweep({ left, top, right, bottom }, phase, sweep, (bottom - top) * BAND);
}

function dropSheet(scroller: HTMLElement): void {
  sheets.get(scroller)?.cover.element.remove();
  sheets.delete(scroller);
}

// ---- The reader's own moves ----

/** These keys do not move the page, or are what started the jump. */
const IDLE_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "Enter"]);

/** Jumps in this scroller end with the page, and give way to the reader. */
export function mountJumps(scroller: HTMLElement): PageFeature {
  const lifecycle = new AbortController();
  const options = { signal: lifecycle.signal, capture: true, passive: true } as const;
  const cancel = () => cancelJump(scroller);
  // Before anyone else hears them: what they do next starts from the page as it stands.
  window.addEventListener("wheel", cancel, options);
  window.addEventListener("touchstart", cancel, options);
  window.addEventListener("keydown", (event) => !IDLE_KEYS.has(event.key) && cancel(), options);
  window.addEventListener("resize", settlePage, options);
  reduced.addEventListener("change", settlePage, { signal: lifecycle.signal });
  return {
    root: scroller,
    destroy() {
      lifecycle.abort();
      forget(scroller);
      dropSheet(scroller);
    },
  };
}
