import { isHomePath, routes } from "../config/routes";
import { bindAboutControl, closeAbout, isAboutPanelOpen, isRouting, openAbout, pageUnderPanel } from "./about-panel";
import { createNavigationTransition } from "./navigation-transition";
import { getLanguage, setLanguage } from "./preferences/language";
import { getTheme, setTheme } from "./preferences/theme";

/** Event the home's harbour listens for (Task 17): HOME was pressed on the home itself. */
export const HARBOUR_HOME_EVENT = "harbour:home";

/** At most this many same-page entries (fragments) are skipped by one BACK. */
const MAX_FRAGMENT_HOPS = 20;

const modified = (event: MouseEvent) => event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
const pageKey = () => location.pathname + location.search;

/** The persisted navbar owns one set of listeners and timelines. */
export function initializeNavigation(navbar: HTMLElement, canGoBack: () => boolean, initialPathname = location.pathname) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const themeButton = navbar.querySelector<HTMLButtonElement>("#theme-toggle");
  const languageButton = navbar.querySelector<HTMLButtonElement>(".language-control");
  // Query BACK before the transition runs: on /home the transition detaches it.
  const backLink = navbar.querySelector<HTMLAnchorElement>("#nav-back");
  const homeLink = navbar.querySelector<HTMLAnchorElement>(".nav-home");
  const grid = navbar.querySelector<HTMLElement>(".navbar-grid");
  const aboutLink = navbar.querySelector<HTMLAnchorElement>("#nav-about");
  const aboutLabel = aboutLink?.querySelector<HTMLElement>(".about-label");
  const aboutClose = aboutLink?.querySelector<HTMLElement>(".about-close");

  const transition = createNavigationTransition(navbar, initialPathname);

  /**
   * Un solo link: chiuso -> "ABOUT" verso /about, aperto -> "X" verso la home (senza JS sono questi
   * href a funzionare). Lo chiama about-panel.ts a ogni apertura e chiusura; la X resta finché la
   * chiusura non è finita. BACK esce mentre About copre la pagina e rientra a pannello chiuso.
   */
  function setAboutOpen(open: boolean, closing = false): void {
    if (!grid || !aboutLink) return;
    grid.dataset.about = open || closing ? "open" : "closed";
    grid.dataset.aboutTarget = open ? "open" : "closed";
    aboutLink.href = open ? routes.home : routes.about;
    aboutLabel?.setAttribute("aria-hidden", String(open || closing));
    aboutClose?.setAttribute("aria-hidden", String(!(open || closing)));
    aboutLink.setAttribute("aria-expanded", String(open));
    if (open) transition.update(routes.about);
    else if (!closing) transition.update(location.pathname);
  }

  themeButton?.removeAttribute("disabled");
  languageButton?.removeAttribute("disabled");
  bindAboutControl(setAboutOpen);

  themeButton?.addEventListener("click", () => {
    setTheme(getTheme() === "dark" ? "light" : "dark");
  }, options);

  languageButton?.addEventListener("click", () => {
    setLanguage(getLanguage() === "it" ? "en" : "it");
  }, options);

  /**
   * BACK goes to the previous page of the site. The site's own anchors replace their entry
   * (navigation-anchors.ts), but an entry that only changes the fragment can still come from outside
   * (the address bar): while the traversal lands on the same page, go back once more.
   * The browser traverses asynchronously: until it lands, another press is the same BACK (a double
   * click would otherwise go two entries back, out of the site).
   */
  let stopSkipping: (() => void) | undefined;
  function back(): void {
    if (stopSkipping) return;
    const page = pageKey();
    const skipping = new AbortController();
    let hops = 0;
    const timeout = window.setTimeout(() => stopSkipping?.(), 1000);
    stopSkipping = () => {
      window.clearTimeout(timeout);
      skipping.abort();
      stopSkipping = undefined;
    };
    // Runs after the router's own popstate listener (registered when the router loaded).
    window.addEventListener("popstate", () => {
      if (pageKey() === page && ++hops <= MAX_FRAGMENT_HOPS) history.back();
      else stopSkipping?.();
    }, { signal: skipping.signal });
    history.back();
  }

  backLink?.addEventListener("click", (event) => {
    if (modified(event)) return;
    if (canGoBack()) {
      event.preventDefault();
      back();
    }
    // Otherwise the link itself: the hierarchical parent (/home) through the router.
  }, options);

  // HOME on the home keeps the page (spec §3): no fetch, no swap. An open About closes as with its X;
  // otherwise the harbour is told, and eases back to its first view (Task 17). On any other page, with
  // a modifier, or while the router is already going somewhere, the link does its usual work.
  homeLink?.addEventListener("click", (event) => {
    if (modified(event) || !isHomePath(pageUnderPanel()) || isRouting()) return;
    event.preventDefault();
    if (isAboutPanelOpen()) closeAbout();
    else document.dispatchEvent(new CustomEvent(HARBOUR_HOME_EVENT));
  }, options);

  // ABOUT apre il pannello sopra la pagina, senza router; X lo chiude (about-panel.ts gestisce la
  // cronologia). Con un modificatore il link fa il suo mestiere (/about in una nuova scheda).
  aboutLink?.addEventListener("click", (event) => {
    if (modified(event)) return;
    event.preventDefault();
    if (isAboutPanelOpen()) closeAbout();
    else openAbout();
  }, options);

  // ESC chiude il pannello come la X (e annulla un'apertura in attesa della pagina).
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !event.defaultPrevented) closeAbout();
  }, options);

  return {
    updateRoute(): void {
      setAboutOpen(isAboutPanelOpen());
    },
    destroy(): void {
      stopSkipping?.();
      bindAboutControl(undefined);
      controller.abort();
      transition.destroy();
    },
  };
}
