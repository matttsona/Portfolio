// Smooth scrolling with Lenis for the site's own scrollers: the page scroller of the manifest pages and
// About's content. It turns the mouse wheel's steps into motion and moves the real scroll position, so
// the rail, the anchors, find-in-page and screen readers see an ordinary scroll.
//
// - Loaded only where it serves: a page that overflows, a mouse, and motion allowed (all three followed
//   live). Touch scrolling is the browser's own, with none of Lenis's listeners in its way.
// - One loop: it runs on gsap.ticker, only while it has somewhere to go.
// - Whoever else moves the scroll wins, at once: a drag of the rail, the keyboard, focus or find-in-page
//   moving into view, a language switch. When the position is not where Lenis left it, Lenis lets go and
//   starts again from there. A key that scrolls stops it before the browser starts: Chromium adds what is
//   written during its own animation to where that ends, and Home would stop short of the top. A wheel step
//   that comes after the key, with the browser still on its way, goes on from wherever that takes the page.
import { gsap } from "gsap";
import type Lenis from "lenis";
import type { PageFeature } from "./page-features";

/** How much of the way is left behind at each 60th of a second: a wheel step comes to rest in about 0.5 s. */
const LERP = 0.18;
/** The browser's own scroll for a key is over within this time (ms). */
const KEYED = 700;

interface Driver {
  /**
   * Moves to `top` over `seconds`; the function returned stops it where it is. `done`: it got there;
   * `lost`: something else moved the scroll, or Lenis went away, and it will not.
   */
  glide(top: number, seconds: number, ease: gsap.EaseFunction, done: () => void, lost: () => void): () => void;
  /** Drops what is left of a wheel's motion. */
  rest(): void;
}

const drivers = new WeakMap<HTMLElement, Driver>();

/** Scrolls to `top`: with Lenis where it runs, else (touch) with a tween of its own. */
export function glideTo(scroller: HTMLElement, top: number, seconds: number, ease: gsap.EaseFunction, done: () => void, lost: () => void): () => void {
  const driver = drivers.get(scroller);
  if (driver) return driver.glide(top, seconds, ease, done, lost);
  const way = { top: scroller.scrollTop };
  const tween = gsap.to(way, { top, duration: seconds, ease, onUpdate: () => (scroller.scrollTop = way.top), onComplete: done });
  return () => tween.kill();
}

/** The scroller stands still from here: before something else moves it, or covers it. */
export function restScroll(scroller: HTMLElement): void {
  drivers.get(scroller)?.rest();
}

export function mountSmoothScroll(scroller: HTMLElement): PageFeature {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const mouse = matchMedia("(pointer: fine)");
  let alive = true, loading = false;
  let stop: (() => void) | undefined;
  const wanted = () => alive && mouse.matches && !calm.matches && scroller.scrollHeight > scroller.clientHeight + 1;

  const sync = async () => {
    if (!wanted()) {
      stop?.();
      stop = undefined;
      return;
    }
    if (stop || loading) return;
    loading = true;
    try {
      const { default: Lenis } = await import("lenis");
      if (wanted()) stop = drive(scroller, Lenis);
    } catch {
      // Not delivered: the scroll stays the browser's.
    } finally {
      loading = false;
    }
  };
  const update = () => void sync();
  const resizes = new ResizeObserver(update);
  resizes.observe(scroller);
  for (const child of scroller.children) resizes.observe(child);
  calm.addEventListener("change", update);
  mouse.addEventListener("change", update);

  return {
    root: scroller,
    destroy() {
      alive = false;
      stop?.();
      resizes.disconnect();
      calm.removeEventListener("change", update);
      mouse.removeEventListener("change", update);
    },
  };
}

const SCROLL_KEYS = new Set(["Home", "End", "PageUp", "PageDown", "ArrowUp", "ArrowDown", " "]);

/**
 * Will the browser scroll this scroller for this key? Not from a field, a pressed button, a scroller inside it
 * or elsewhere. `clicked`: what was pressed last, which the browser scrolls when nothing is focused.
 */
function scrollsWith(scroller: HTMLElement, event: KeyboardEvent, clicked: Element | null): boolean {
  const target = event.target;
  if (!SCROLL_KEYS.has(event.key) || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.closest("input, textarea, select")) return false;
  if (event.key === " " && target.closest("button, summary, [role='button']")) return false;
  let from: Element = target;
  if (target === document.body) {
    if (!clicked || !scroller.contains(clicked)) return true;
    from = clicked;
  }
  if (!scroller.contains(from)) return false;
  for (let el: Element | null = from; el && el !== scroller; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) return false;
  }
  return true;
}

function drive(scroller: HTMLElement, Engine: typeof Lenis): () => void {
  const lenis = new Engine({
    wrapper: scroller,
    content: (scroller.firstElementChild as HTMLElement | null) ?? scroller,
    lerp: LERP,
    // The contents column scrolls by itself, as do wide tables.
    allowNestedScroll: true,
    // The height is read when it is needed: a language switch changes it by thousands of px at once.
    autoResize: false,
    naiveDimensions: true,
  });
  /** Where the last step left the scroll, as the browser rounds it. */
  let left = 0;
  let ticking = false;
  /** Just added: a sleeping ticker calls back at once, before Lenis has been given where to go. */
  let fresh = false;
  /** The last thing pressed, and when a key last had the browser scroll. */
  let clicked: Element | null = null, keyed = -Infinity;
  /** The glide under way was let go of. */
  let lost: (() => void) | undefined;

  const rest = () => {
    // (Its public way to forget where it was going and read where it is.)
    lenis.stop();
    lenis.start();
  };
  const tick = () => {
    if (lenis.isScrolling === "smooth" && Math.abs(scroller.scrollTop - left) > 1) {
      const ahead = lenis.targetScroll - lenis.animatedScroll;
      rest();
      // (The wheel's, not a jump's: that has a place to go to.)
      if (!lost && performance.now() - keyed < KEYED) lenis.scrollTo(scroller.scrollTop + ahead, { programmatic: false, lerp: LERP });
    }
    if (lenis.isScrolling === "smooth") {
      lenis.raf(performance.now());
      left = scroller.scrollTop;
    }
    if (lenis.isScrolling === "smooth" || fresh) {
      fresh = false;
      return;
    }
    gsap.ticker.remove(tick);
    ticking = false;
    lost?.();
  };
  const start = () => {
    if (Math.abs(scroller.scrollTop - (ticking ? left : lenis.animatedScroll)) > 1) rest();
    if (ticking) return;
    ticking = fresh = true;
    left = scroller.scrollTop;
    // Its clock stood still meanwhile: the first step counts from now.
    lenis.time = performance.now();
    gsap.ticker.add(tick);
  };
  lenis.on("virtual-scroll", start);
  const onKey = (event: KeyboardEvent) => {
    if (!scrollsWith(scroller, event, clicked)) return;
    keyed = performance.now();
    if (ticking) rest();
  };
  const onPress = (event: PointerEvent) => {
    clicked = event.target instanceof Element ? event.target : null;
    // From here the scroll may be a hand's (the rail's drag): nothing of a key's is left to go on from.
    keyed = -Infinity;
  };
  window.addEventListener("keydown", onKey, { capture: true });
  window.addEventListener("pointerdown", onPress, { capture: true, passive: true });

  drivers.set(scroller, {
    glide(top, seconds, ease, done, onLost) {
      let over = false;
      const end = () => {
        over = true;
        if (lost === lose) lost = undefined;
      };
      const lose = () => {
        end();
        onLost();
      };
      start();
      rest();
      lost = lose;
      lenis.scrollTo(top, { duration: seconds, easing: ease, onComplete: () => {
        if (over) return;
        end();
        done();
      } });
      return () => {
        if (over) return;
        end();
        rest();
      };
    },
    rest,
  });
  return () => {
    drivers.delete(scroller);
    gsap.ticker.remove(tick);
    window.removeEventListener("keydown", onKey, { capture: true });
    window.removeEventListener("pointerdown", onPress, { capture: true });
    lenis.destroy();
    lost?.();
  };
}
