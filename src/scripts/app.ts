import { isAboutPath } from "../config/routes";
import {
  aboutAfterSwap, closeAboutPanel, holdAboutTraversal, isAboutPanelShown, mountAboutPanel, openAboutPanel, setAboutRouting, unmountAboutPanel,
} from "./about-panel";
import { initializeNavigation } from "./navigation";
import { endPassage, passageAfterSwap, passageBeforeSwap, startPassage } from "./manifest/passage";
import { warmHarbour } from "./hub/harbour/warm";
import { showLessonLeft } from "./learn/course-passage";
import { replaceInPageAnchors } from "./navigation-anchors";
import { destroyPageFeatures, mountPageFeatures } from "./page-features";
import { applyLanguage, getLanguage } from "./preferences/language";
import { applyTheme, getTheme } from "./preferences/theme";
import { rememberScroll, restoreScroll, restoreScrollOnLoad } from "./scroll-memory";

const lifecycle = new AbortController();
const options = { signal: lifecycle.signal };
let navigation: ReturnType<typeof initializeNavigation> | undefined;
let initializedNavbar: HTMLElement | undefined;
let renderedPathname = location.pathname;

// Own one namespaced field instead of depending on Astro's internal history index.
const historyKey = "portfolioDepth";
function readDepth(): number {
  const value: unknown = history.state?.[historyKey];
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}
let depth = readDepth();
let incomingDepth = depth;
/** The swap under way goes back or forward: the page returns to where it was read. */
let traversing = false;
/**
 * The depth of the entry in the address bar. During a traversal that is already the entry it goes to,
 * while `depth` follows only after the swap; `depth` stands in for entries without state (a fragment
 * typed in the address bar), which belong to the page on screen.
 */
const currentDepth = () => (history.state ? readDepth() : depth);
/** BACK goes back in history only while a page of this site pushed by the router is behind this one. */
const canGoBack = () => currentDepth() > 0;

// In-page anchors replace the current entry instead of pushing one (navigation-anchors.ts).
replaceInPageAnchors(lifecycle.signal);

function dispose(): void {
  navigation?.destroy();
  navigation = undefined;
  initializedNavbar = undefined;
}

function initialize(): void {
  // A direct load focuses nothing: give the scroller focus so Space/PageDown/arrows scroll it.
  const scroller = document.querySelector<HTMLElement>("[data-page-scroller]");
  if (scroller && !isAboutPath(location.pathname) && (!document.activeElement || document.activeElement === document.body)) {
    scroller.focus({ preventScroll: true });
  }
  // Idempotente: il pannello è nel layout e persiste; al primo caricamento di /about è già aperto.
  mountAboutPanel();
  initializeNavbar();
  // Last: page features read the final language and the focused scroller. Idempotent per root.
  mountPageFeatures(document);
  warmHarbour();
}

function initializeNavbar(): void {
  const navbar = document.querySelector<HTMLElement>(".navbar");
  if (navbar === initializedNavbar) {
    navigation?.updateRoute();
    renderedPathname = location.pathname;
    return;
  }
  dispose();
  if (!navbar) return;
  initializedNavbar = navbar;
  applyTheme(document, getTheme());
  applyLanguage(document, getLanguage());
  navigation = initializeNavigation(navbar, canGoBack, renderedPathname);
  navigation.updateRoute();
  renderedPathname = location.pathname;
}

// Aprire e chiudere About non passa dal router (about-panel.ts). Qui restano due casi:
// - Indietro/Avanti tra la voce /about dell'overlay e la pagina sotto: il pannello si muove, la
//   pagina resta (nessun fetch, nessuno swap);
// - una navigazione vera con il pannello aperto (HOME, la X di un /about diretto, Indietro verso
//   un'altra pagina): il pannello si chiude PRIMA dello swap, mentre Astro scarica la nuova pagina.
document.addEventListener("astro:before-preparation", (event) => {
  const held = holdAboutTraversal(event);
  endPassage();
  if (held) return;
  // The entry being left is still in the address bar (not on a traversal: it was written as the scroll came to rest).
  rememberScroll();
  setAboutRouting(event.signal);
  // Between a manifesto's story and its text the page changes under the letters, on the way to the home and in the
  // course under paper (manifest/passage.ts). Under About, going home, it is there from the start: the page does not show again.
  const covered = isAboutPanelShown();
  if (!covered || !isAboutPath(event.to.pathname)) startPassage(event, covered);
  if (!covered) return;
  if (isAboutPath(event.to.pathname)) {
    openAboutPanel();
    return;
  }
  const originalLoader = event.loader;
  event.loader = async () => {
    try {
      await Promise.all([closeAboutPanel(event.signal), originalLoader()]);
    } catch (error) {
      if (!event.signal.aborted) openAboutPanel();
      throw error;
    }
  };
}, options);

// A step back or forward the browser has already shown by itself (Safari's swipe) is not shown twice. Only
// popstate tells, and the router has prepared the navigation inside its own listener, registered before this
// one: the passage it began goes in the same task, before anything of it is painted.
window.addEventListener("popstate", (event) => event.hasUAVisualTransition && endPassage(), options);

// Brought back as it was left by the browser (its back/forward cache): the navigation that took the visitor
// away is over, and ABOUT does not wait for it any more. (The harbour sees to itself.)
window.addEventListener("pagehide", (event) => event.persisted && endPassage(), options);
window.addEventListener("pageshow", (event) => event.persisted && setAboutRouting(null), options);

document.addEventListener("astro:before-swap", (event) => {
  passageBeforeSwap(event);
  // First the page to come, whatever the one being left does as it goes.
  traversing = event.navigationType === "traverse";
  // The router pushes an entry unless the URL it goes to is the one in the address bar (then it stays
  // on the current entry). Compare with location, not event.from: the router does not see the About
  // overlay's pushState, so with the panel open event.from is the page under it, not /about (M-6).
  const pushesEntry = event.navigationType === "push" && event.to.href !== location.href;
  incomingDepth = event.navigationType === "traverse" ? readDepth() : currentDepth() + (pushesEntry ? 1 : 0);
  // Keep the live header even if an older open page still uses a previous persist
  // key. Replacing it here would discard the running BACK animation.
  const incomingNavbar = event.newDocument.querySelector(".navbar");
  const persistenceKey = initializedNavbar?.getAttribute("data-astro-transition-persist");
  if (incomingNavbar && persistenceKey) {
    incomingNavbar.setAttribute("data-astro-transition-persist", persistenceKey);
  } else {
    dispose();
  }
  applyTheme(event.newDocument, getTheme());
  applyLanguage(event.newDocument, getLanguage());
  // The outgoing page's triggers, observers and inline styles go before its DOM does.
  destroyPageFeatures();
  // GSAP animates the live controls. Native snapshots would cover them and briefly
  // intercept clicks even though this layout disables page transition animations.
  event.viewTransition.ready.catch(() => {});
  event.viewTransition.skipTransition();
}, options);

document.addEventListener("astro:after-swap", () => {
  depth = incomingDepth;
  // No URL argument: the entry keeps its URL, fragment included.
  history.replaceState({ ...history.state, [historyKey]: depth }, "", undefined);
  const focusTarget = isAboutPath(location.pathname) || isAboutPath(renderedPathname) ? "#nav-about" : "#main-content";
  // main is the scroller on reading pages: focused, so keys scroll it without a click.
  document.querySelector<HTMLElement>(focusTarget)?.focus({ preventScroll: true });
  // La pagina nuova sta sotto il pannello persistente: se è aperto, il nuovo main diventa inert;
  // la rotta /about lo apre. Sincrono con lo swap, prima del primo paint.
  aboutAfterSwap();
  if (traversing) restoreScroll();
  else showLessonLeft();
  // Bind/update immediately after the swap, without waiting for page scripts to load.
  initialize();
  passageAfterSwap();
}, options);

document.addEventListener("astro:page-load", () => {
  // The page is delivered: an ABOUT pressed during the transition may open now (about-panel.ts).
  setAboutRouting(null);
  initialize();
}, options);
// Also initialize if the module loads after the first page-load event.
initialize();
restoreScrollOnLoad();

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    lifecycle.abort();
    endPassage();
    destroyPageFeatures();
    unmountAboutPanel();
    dispose();
  });
}
