// The About panel (renewal spec §2, Decisions 1–3). It is in the layout of every page, closed and
// inert, and the router persists it. ABOUT opens it at the click over the page that is there (no
// fetch, no swap) and pushes /about; X, Esc or a click outside go back. /about is still a route of its
// own (link, reload, no JS): the home with the panel already open, closing to /home by the router.
import { gsap } from "gsap";
import { navigate, type TransitionBeforePreparationEvent } from "astro:transitions/client";
import { isAboutPath, isHomePath, routes } from "../config/routes";
import { isMessageKey, t } from "../i18n";
import { DITHER_BAND, setDitherFront } from "./about-dither";
import { ABOUT_MOTION } from "./container-motion";
import { settlePage } from "./manifest/jump";
import { getLanguage } from "./preferences/language";
import { rememberScroll } from "./scroll-memory";
import { mountSmoothScroll } from "./smooth-scroll";
import type { PageFeature } from "./page-features";

/** Test-only handle on the panel (the Playwright build, `--mode test`); production drops it. */
export interface AboutProbe {
  /** Holds the panel at `progress` (0 closed, 1 open) and reports the dither band there, in px. */
  seek(progress: number): { band: number };
}

declare global {
  interface HTMLElement {
    aboutProbe?: AboutProbe;
  }
}

/** The navbar's ABOUT/X control (navigation.ts): open, or closing with the X still shown. */
export type AboutControl = (open: boolean, closing?: boolean) => void;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let panel: HTMLElement | undefined;
let context: gsap.Context | undefined;
let tween: gsap.core.Tween | undefined;
let lifecycle: AbortController | undefined;
let observer: ResizeObserver | undefined;
let remeasure = 0;
let navbar: HTMLElement | undefined;
let divider: HTMLElement | undefined;
let edge: SVGLineElement | null = null;
let control: AboutControl | undefined;
let width = 1, height = 1, left = 0, top = 0, buttonWidth = 0, lowerY = 0;
let frontTop = 0, frontBottom = 0;
const motion = { progress: 0 };
/** Where the user wants the panel; the motion catches up. */
let targetOpen = false;
/** The router waits for these before swapping the page under a closing panel (app.ts). */
const closeWaiters: (() => void)[] = [];
let closeTimeout = 0;
/** Smooth scrolling of the panel's content, while the panel is there. */
let smooth: PageFeature | undefined;

// History. An entry this site pushed for the overlay has history.state.aboutOverlay === true, and
// history.state.aboutUnder: the path of the page it was opened over.
/** The page actually under the panel: location says /about while the overlay is open. */
let pagePathname = location.pathname;
/** The state of that page's entry, for an overlay opened from an entry the browser made without one. */
let pageState: unknown = history.state;
/** The router prepared the traversal being dispatched (holdAboutTraversal saw it); popstate resets it. */
let traversalPrepared = false;
/** A close went back in history and its traversal has not reached the router yet. */
let leaving = false;
/** ABOUT again before that traversal landed: /about goes back on the stack when it does. */
let reopen = false;
/**
 * The router navigation running (app.ts), by its signal: an open waits for its page. A navigation
 * that is superseded without a page-load (a same-page hash link) is aborted, and stops counting.
 */
let routing: AbortSignal | null = null;
let waiting = 0;
/**
 * Longest wait for a transition before ABOUT gives up waiting: the close the router waits for,
 * twice over, plus the harbour wipe's own fail-safe (SWAP_WAIT, 4s). A missed lifecycle event
 * must never leave the control dead.
 */
const OPEN_WAIT = ABOUT_MOTION.close.duration * 2000 + 4000;

const samePath = (a: string, b: string) => a.replace(/\/+$/, "") === b.replace(/\/+$/, "");
const aboutButton = () => document.querySelector<HTMLElement>("#nav-about");
const pageContent = () => document.getElementById("main-content");
const skipLink = () => document.querySelector<HTMLAnchorElement>(".skip-link");

/** The page an overlay entry was recorded over (undefined for entries without it). */
function underOf(state: unknown): string | undefined {
  const under: unknown = (state as { aboutUnder?: unknown } | null)?.aboutUnder;
  return typeof under === "string" ? under : undefined;
}

/** Pushes the overlay entry /about over the page that is there, with its router index, BACK depth and scroll position. */
function pushOverlay(): void {
  settlePage();
  rememberScroll();
  history.pushState({ ...(history.state ?? pageState), aboutOverlay: true, aboutUnder: pagePathname }, "", routes.about);
}

function frontAt(y: number): number {
  return frontTop + (frontBottom - frontTop) * Math.max(0, Math.min(1, y / height));
}

/** The band widens with the front as it leaves the panel's left edge, so it never pops in. */
const bandWidth = () => Math.min(DITHER_BAND, Math.max(0, Math.min(frontTop, frontBottom)));

/**
 * The page under the panel dithers out along its front. The harbour is a drawing and stays in view
 * beside the panel, with the fringe over it. Every other page is text, which would be left cut
 * mid-word: there the front runs ahead of the panel, on the same motion, and at rest it is past the
 * viewport's right edge, so nothing of the page is left. Reduced motion has no fringe: the harbour
 * keeps the plain edge, a page of text is hidden and shown at once.
 */
function hidePage(progress: number): void {
  const wholePage = !isHomePath(pageUnderPanel());
  if (progress === 0 || (reducedMotion.matches && !wholePage)) return setDitherFront(null);
  const ahead = wholePage ? Math.max(0, window.innerWidth - left - width) * progress : 0;
  setDitherFront(left + frontTop + ahead, {
    y: top, slope: (frontBottom - frontTop) / height, band: reducedMotion.matches ? 0 : bandWidth(),
  });
}

function geometry(): void {
  if (!panel) return;
  const progress = motion.progress;
  const lean = Math.min(ABOUT_MOTION.slash, width * .18) * 4 * progress * (1 - progress);
  frontTop = width * progress + lean;
  frontBottom = width * progress - lean;
  // On the surface too: WebKit repaints its clip when the inherited value changes, but goes on hit-testing
  // the old one, and the open panel took neither the wheel nor a click.
  for (const part of [panel, panel.querySelector<HTMLElement>(".about-surface")]) {
    part?.style.setProperty("--about-front-top", `${frontTop}px`);
    part?.style.setProperty("--about-front-bottom", `${frontBottom}px`);
  }
  // Pixel coordinates, on a sibling layer outside the surface's clip-path.
  edge?.setAttribute("x1", String(frontTop - .75));
  edge?.setAttribute("x2", String(frontBottom - .75));
  edge?.setAttribute("y2", String(height));
  if (edge?.ownerSVGElement) edge.ownerSVGElement.style.visibility = progress > 0 ? "visible" : "hidden";
  // Navbar rules give way to the panel: each one restarts where the front
  // crosses its own row. The divider shares the panel's top boundary (y = 0).
  navbar?.style.setProperty("--about-rule-bottom", `${Math.max(buttonWidth, frontAt(lowerY))}px`);
  divider?.style.setProperty("--about-rule-middle", `${Math.max(buttonWidth, frontTop)}px`);
  hidePage(progress);
}

function accessibility(): void {
  if (!panel) return;
  // Runs every frame: write only on change, since both attributes restyle the subtree.
  const inert = !targetOpen || motion.progress < 1;
  const hidden = String(!targetOpen && motion.progress === 0);
  if (panel.inert !== inert) panel.inert = inert;
  if (panel.getAttribute("aria-hidden") !== hidden) panel.setAttribute("aria-hidden", hidden);
}

function render(): void {
  geometry();
  accessibility();
}

function measure(): void {
  remeasure = 0;
  const button = aboutButton();
  if (!panel || !button || !navbar) return;
  const rect = button.getBoundingClientRect();
  panel.style.setProperty("--about-start-x", `${rect.x}px`);
  panel.style.setProperty("--about-start-y", `${rect.y}px`);
  const bounds = panel.getBoundingClientRect();
  width = Math.max(1, bounds.width); height = Math.max(1, bounds.height);
  left = bounds.left; top = bounds.top;
  edge?.ownerSVGElement?.setAttribute("viewBox", `0 0 ${width} ${height}`);
  buttonWidth = rect.width;
  lowerY = navbar.getBoundingClientRect().bottom - bounds.top;
  geometry();
}

/**
 * Resize observations re-measure on the next frame: measuring inside the callback writes the very
 * properties that resize the observed boxes, and browsers report that as a ResizeObserver loop.
 */
function scheduleMeasure(): void {
  if (!remeasure) remeasure = requestAnimationFrame(measure);
}

/** Every close that reached 0 releases whoever waits for it, and the X becomes ABOUT again. */
function settled(): void {
  if (targetOpen || motion.progress > 0) return;
  window.clearTimeout(closeTimeout);
  smooth?.destroy();
  smooth = undefined;
  control?.(false);
  for (const done of closeWaiters.splice(0)) done();
}

/** Moves toward targetOpen from wherever the panel is, for the matching share of the duration. */
function animate(): void {
  tween?.kill();
  tween = undefined;
  const to = targetOpen ? 1 : 0;
  const distance = Math.abs(to - motion.progress);
  if (reducedMotion.matches || distance === 0 || !context) {
    motion.progress = to;
    render();
    settled();
    return;
  }
  const { duration, ease } = targetOpen ? ABOUT_MOTION.open : ABOUT_MOTION.close;
  context.add(() => {
    tween = gsap.to(motion, {
      progress: to, duration: duration * distance, ease,
      onUpdate: render,
      onComplete: () => { tween = undefined; render(); settled(); },
    });
  });
  // The first frame is already on its way: aria-hidden and the dither start now.
  accessibility();
}

/** Title and description follow the panel, in the current language; closing restores the page's. */
const HEAD = [["title", "data-i18n", "about.title"], ['meta[name="description"]', "data-i18n-content", "about.description"]] as const;
function retitle(open: boolean): void {
  const locale = getLanguage();
  for (const [selector, binding, aboutKey] of HEAD) {
    const element = document.head.querySelector(selector);
    const pageKey = element?.getAttribute("data-page-i18n") ?? element?.getAttribute(binding);
    if (!element || !pageKey) continue;
    element.setAttribute("data-page-i18n", pageKey);
    const key = open ? aboutKey : pageKey;
    element.setAttribute(binding, key);
    if (!isMessageKey(key)) continue;
    if (binding === "data-i18n") element.textContent = t(key, locale);
    else element.setAttribute("content", t(key, locale));
  }
}

/**
 * The page under the open panel is out of reach for focus and pointer, like content it covers. The
 * skip link then leads into the panel, the main content while it is open (M-4).
 */
function coverPage(): void {
  const main = pageContent();
  if (main && main.inert !== targetOpen) main.inert = targetOpen;
  skipLink()?.setAttribute("href", targetOpen ? `#${panel?.id || "about-panel"}` : `#${main?.id || "main-content"}`);
}

function smoothContent(): void {
  const content = panel?.querySelector<HTMLElement>(".about-scroll");
  if (content) smooth ??= mountSmoothScroll(content);
}

/** Opens or closes the panel itself; history is the callers' business. */
function show(open: boolean): void {
  if (!panel || open === targetOpen) return;
  targetOpen = open;
  if (open) {
    // (A close given up half way must not be finished by its fail-safe.)
    window.clearTimeout(closeTimeout);
    // The page under it stands still from now on.
    settlePage();
    smoothContent();
  }
  if (open) for (const done of closeWaiters.splice(0)) done();
  else if (panel.contains(document.activeElement)) aboutButton()?.focus({ preventScroll: true });
  control?.(open, !open);
  retitle(open);
  // The focus leaves the page before it turns inert (M-3): a mouse click focuses nothing in Safari.
  if (open) {
    const focus = document.activeElement;
    if (!focus || focus === document.body || pageContent()?.contains(focus)) aboutButton()?.focus({ preventScroll: true });
  }
  coverPage();
  animate();
}

function busy(): boolean {
  // The home's star wipe runs before its router navigation starts: it is part of the transition.
  return (routing !== null && !routing.aborted)
    || document.documentElement.hasAttribute("data-astro-transition")
    || document.querySelector("[data-harbour-opening]") !== null;
}

/**
 * ABOUT during a page transition: open over the page it delivers, never over a half-swapped one.
 * Past OPEN_WAIT the flags are taken as stale and the panel opens, unless the router is swapping
 * right then: that open is dropped (ABOUT works again at once).
 */
function waitToOpen(): void {
  if (waiting) return;
  const deadline = performance.now() + OPEN_WAIT;
  const check = (now: number) => {
    if (busy() && now < deadline) {
      waiting = requestAnimationFrame(check);
      return;
    }
    waiting = 0;
    if (document.documentElement.hasAttribute("data-astro-transition")) return;
    routing = null;
    if (panel && !targetOpen) openNow();
  };
  waiting = requestAnimationFrame(check);
}

function cancelWait(): void {
  cancelAnimationFrame(waiting);
  waiting = 0;
}

/** ABOUT: the panel starts at once over the current page, and /about becomes a new history entry. */
export function openAbout(): void {
  if (!panel || targetOpen) return;
  if (busy()) return waitToOpen();
  openNow();
}

function openNow(): void {
  cancelWait();
  if (leaving) {
    // Closed a moment ago and its Back has not landed: that traversal puts /about back.
    reopen = true;
    show(true);
    return;
  }
  if (!isAboutPath(location.pathname)) pushOverlay();
  show(true);
}

/** X, Esc or a click outside: back to the page under the panel. */
export function closeAbout(): void {
  cancelWait();
  if (!panel || !targetOpen) return;
  reopen = false;
  if (leaving) {
    show(false);
  } else if (history.state?.aboutOverlay === true) {
    // The overlay pushed /about: Back pops it, and its traversal only confirms the close.
    leaving = true;
    show(false);
    history.back();
  } else {
    // A direct visit or a reload of /about: the page under is that route, so the router goes home.
    void navigate(routes.home, { history: "replace" });
  }
}

/**
 * astro:before-preparation (app.ts). Back/Forward between an overlay entry and the page under it
 * moves the panel and leaves the page alone: returns true when it took the navigation over.
 */
export function holdAboutTraversal(event: TransitionBeforePreparationEvent): boolean {
  if (event.navigationType !== "traverse" || !panel) return false;
  traversalPrepared = true;
  const wasLeaving = leaving;
  leaving = false;
  const toOverlay = history.state?.aboutOverlay === true;
  const under = toOverlay ? underOf(history.state) : undefined;
  if (under !== undefined && !samePath(under, pageUnderPanel())) {
    // An overlay entry recorded over another page (M-5): the router brings that page back, and the
    // panel opens over it after the swap (aboutAfterSwap), as it was when the entry was made.
    event.to = new URL(under, location.href);
    reopen = false;
    return false;
  }
  if (!toOverlay && !((targetOpen || wasLeaving) && samePath(event.to.pathname, pagePathname))) {
    reopen = false;
    return false;
  }
  // The router must neither fetch nor swap the page: this navigation stays pending until the next
  // one, which aborts it as the router does with every superseded navigation. (Router behaviour of
  // Astro 7.4: doPreparation awaits the loader, the next transition() aborts it. The history tests in
  // about-panel.spec.ts and navigation.spec.ts fail if an upgrade changes that.)
  event.loader = () => new Promise<void>(() => {});
  routing = null;
  if (toOverlay) {
    show(true);
  } else if (reopen) {
    pushOverlay();
  } else {
    show(false);
    // A click outside may have left the focus on the page's body.
    const focus = document.activeElement;
    if (!focus || focus === document.body || panel.contains(focus)) aboutButton()?.focus({ preventScroll: true });
  }
  reopen = false;
  // The navbar follows the URL that is there now (BACK comes back on a page that has it).
  control?.(targetOpen, !targetOpen && motion.progress > 0);
  return true;
}

/** app.ts: a router navigation started (before-preparation: its signal) or settled (page-load: null). */
export function setAboutRouting(navigation: AbortSignal | null): void {
  routing = navigation;
}

/** astro:after-swap: a new page is under the panel; /about's own route opens it. */
export function aboutAfterSwap(): void {
  // On an overlay entry, the page swapped in is the one it was recorded over (holdAboutTraversal).
  const under = history.state?.aboutOverlay === true ? underOf(history.state) : undefined;
  pagePathname = isAboutPath(location.pathname) && under !== undefined ? under : location.pathname;
  pageState = history.state;
  leaving = false;
  reopen = false;
  if (!panel) return;
  if (isAboutPath(location.pathname) && !targetOpen) return show(true);
  if (targetOpen) retitle(true);
  coverPage();
  render();
}

export function unmountAboutPanel(): void {
  cancelWait();
  cancelAnimationFrame(remeasure);
  remeasure = 0;
  window.clearTimeout(closeTimeout);
  for (const done of closeWaiters.splice(0)) done();
  lifecycle?.abort(); observer?.disconnect(); context?.revert();
  smooth?.destroy();
  smooth = undefined;
  setDitherFront(null);
  if (panel) {
    panel.inert = true;
    panel.setAttribute("aria-hidden", "true");
    if (import.meta.env.MODE === "test") delete panel.aboutProbe;
  }
  if (targetOpen) {
    const main = pageContent();
    if (main) main.inert = false;
  }
  navbar?.style.removeProperty("--about-rule-bottom");
  divider?.style.removeProperty("--about-rule-middle");
  edge = null;
  navbar = undefined; divider = undefined; tween = undefined;
  lifecycle = undefined; observer = undefined; context = undefined;
  panel = undefined; targetOpen = false;
}

/** Idempotent: binds the persisted panel once, in the state the server rendered (open on /about). */
export function mountAboutPanel(): void {
  const next = document.querySelector<HTMLElement>(".about-panel") ?? undefined;
  if (next === panel) {
    if (next) measure();
    return;
  }
  unmountAboutPanel();
  if (!next) return;
  panel = next;
  pagePathname = location.pathname;
  pageState = history.state;
  targetOpen = next.getAttribute("aria-hidden") === "false";
  motion.progress = targetOpen ? 1 : 0;
  if (targetOpen && history.state?.aboutOverlay === true) {
    // A reload of an overlay entry: the server rendered /about over the home, so this is a direct
    // entry now (Decision 2), and its close goes home through the router instead of Back.
    const state = { ...history.state };
    delete state.aboutOverlay;
    delete state.aboutUnder;
    history.replaceState(state, "", undefined);
  }
  edge = panel.querySelector<SVGLineElement>(".about-edge line");
  navbar = document.querySelector<HTMLElement>(".navbar") ?? undefined;
  divider = navbar?.querySelector<HTMLElement>(".nav-third-divider") ?? undefined;
  lifecycle = new AbortController();
  const signal = lifecycle.signal;
  context = gsap.context(() => {}, next);
  measure();
  observer = new ResizeObserver(scheduleMeasure);
  if (navbar) observer.observe(navbar);
  observer.observe(next);
  window.addEventListener("resize", measure, { signal });
  document.addEventListener("pointerdown", event => {
    if (!targetOpen || event.button !== 0 || !(event.target instanceof Element)) return;
    // The navbar is not "outside": its links navigate (closing the panel on the way) or open a tab.
    // Nor is the skip link, which leads into the panel while it is open.
    if (panel?.contains(event.target) || event.target.closest(".navbar, .skip-link")) return;
    // Inert content can retarget pointer events to an ancestor while opening.
    if (panel) {
      const rect = panel.getBoundingClientRect();
      if (event.clientY >= rect.top && event.clientY <= rect.bottom && event.clientX >= rect.left && event.clientX <= rect.left + frontAt(event.clientY - rect.top)) return;
    }
    closeAbout();
  }, { capture: true, signal });
  // While open, the skip link leads into the panel (M-4): focus its scroll region, no history entry.
  // Capture: before the router and the in-page anchors (navigation-anchors.ts) see the click.
  document.addEventListener("click", event => {
    if (!targetOpen || event.button !== 0 || !(event.target instanceof Element) || !event.target.closest(".skip-link")) return;
    event.preventDefault();
    panel?.querySelector<HTMLElement>(".about-scroll")?.focus();
  }, { capture: true, signal });
  // The router handles a traversal inside its own popstate listener, registered before this one
  // (holdAboutTraversal has run by now). One it ignores (an entry without state) still ends a close.
  window.addEventListener("popstate", () => {
    const prepared = traversalPrepared;
    traversalPrepared = false;
    if (leaving) {
      leaving = false;
      if (reopen) pushOverlay();
      reopen = false;
      return;
    }
    if (prepared) return;
    // A traversal the router never prepared: it takes "back from a URL with a fragment to the same
    // path" for an in-page move, and it ignores entries without state. From the overlay back to the
    // page under it (a reading page at #n), the panel still has to follow the entry.
    const toOverlay = history.state?.aboutOverlay === true;
    if (toOverlay === targetOpen) return;
    if (toOverlay ? !samePath(underOf(history.state) ?? pageUnderPanel(), pageUnderPanel()) : !samePath(location.pathname, pagePathname)) return;
    show(toOverlay);
    control?.(targetOpen, !targetOpen && motion.progress > 0);
  }, { signal });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      tween?.kill();
      tween = undefined;
      motion.progress = targetOpen ? 1 : 0;
    }
    render();
    settled();
  }, { signal });
  document.fonts.ready.then(() => { if (!signal.aborted) measure(); });
  coverPage();
  render();
  if (targetOpen) smoothContent();
  control?.(targetOpen);
  if (import.meta.env.MODE === "test") {
    next.aboutProbe = {
      seek(progress) {
        tween?.kill();
        tween = undefined;
        motion.progress = progress;
        render();
        return { band: bandWidth() };
      },
    };
  }
}

/** The path of the page on screen: under the panel when it is open (/about's own route is the home). */
export function pageUnderPanel(): string {
  return isAboutPath(pagePathname) ? routes.home : pagePathname;
}

/** A router navigation is running (from its preparation to its page-load). */
export function isRouting(): boolean {
  return (routing !== null && !routing.aborted) || document.documentElement.hasAttribute("data-astro-transition");
}

/** The panel is open or on its way there (the X shows). */
export function isAboutPanelOpen(): boolean {
  return targetOpen;
}

/** Open, or still closing: what covers the page while a navigation starts. */
export function isAboutPanelShown(): boolean {
  return targetOpen || motion.progress > 0;
}

/** Opens the panel without touching history: the router is already going to /about, or came back. */
export function openAboutPanel(): void {
  show(true);
}

/** Closes the panel for a router navigation; resolves when it is closed (or the navigation is aborted). */
export function closeAboutPanel(signal?: AbortSignal): Promise<void> {
  if (!panel || signal?.aborted) return Promise.resolve();
  show(false);
  if (motion.progress === 0) return Promise.resolve();
  return new Promise<void>(resolve => {
    const done = () => {
      signal?.removeEventListener("abort", done);
      resolve();
    };
    closeWaiters.push(done);
    signal?.addEventListener("abort", done, { once: true });
    // Hidden tabs run no frames: never hold a navigation much longer than the close itself.
    window.clearTimeout(closeTimeout);
    closeTimeout = window.setTimeout(() => {
      tween?.kill();
      tween = undefined;
      motion.progress = 0;
      render();
      settled();
    }, ABOUT_MOTION.close.duration * 1000 + 400);
  });
}

/** navigation.ts binds its ABOUT/X control here and gets the current state at once. */
export function bindAboutControl(next: AboutControl | undefined): void {
  control = next;
  control?.(targetOpen, !targetOpen && motion.progress > 0);
}

if (import.meta.hot) import.meta.hot.dispose(unmountAboutPanel);
