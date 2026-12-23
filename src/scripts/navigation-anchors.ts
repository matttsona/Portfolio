// In-page anchors (the reading page's contents and references, the skip link) move within the page:
// they replace the current history entry instead of pushing one. A pushed "#n" entry made BACK and the
// browser's back only scroll the page (spec 2026-12-18 §4); now Back always leaves the page.
//
// The router still does the move (navigate with history "replace"), so everything else stays native:
// the fragment scroll, :target, the focus moved to a focusable target, and a pending navigation to
// another page is superseded as with any router navigation. The entry's state is handed over whole, so
// the router's index and the site's own fields (BACK depth, About overlay) survive the replacement.
//
// On a page that scrolls inside itself the way there is animated (manifest/jump.ts). The native move comes
// first and whole, within the click; the page is then put back where it was, before anything is painted,
// and jumps to the place the browser had chosen. So the URL, :target and the focus are the browser's, and
// stay so when the reader interrupts the jump.
import { navigate } from "astro:transitions/client";
import { isAboutPath } from "../config/routes";
import { isAboutPanelOpen } from "./about-panel";
import { fragmentTarget, jumpTo, offsetOf, titleOf } from "./manifest/jump";

/** The same page, with a fragment: what the router would treat as an in-page move. */
function inPageTarget(event: MouseEvent): { link: HTMLAnchorElement; href: string } | undefined {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof HTMLAnchorElement)) return;
  if ((link.target && link.target !== "_self") || link.hasAttribute("download") || link.dataset.astroReload !== undefined) return;
  const to = new URL(link.href);
  if (!to.hash || to.origin !== location.origin || to.pathname !== location.pathname || to.search !== location.search) return;
  return { link, href: to.href };
}

/**
 * Listens on <html>, which the router keeps across swaps: after the link's own handlers (back to top
 * prevents the default and scrolls by itself) and before the router's click listener on document.
 */
export function replaceInPageAnchors(signal: AbortSignal): void {
  document.documentElement.addEventListener("click", (event) => {
    // With About open the URL is /about while the page under it is another: about-panel.ts owns the
    // one in-page link that can be used then (the skip link). Once the URL is the page's again, its
    // links work here, even if the panel is still on its way out.
    if (isAboutPanelOpen() || isAboutPath(location.pathname)) return;
    const target = inPageTarget(event);
    if (!target) return;
    event.preventDefault();
    // An entry the browser made (a fragment typed in the address bar) has no state, and the router
    // cannot replace an entry without its index: the browser does it, with the same native move.
    const scroller = document.querySelector<HTMLElement>("[data-page-scroller]");
    const from = scroller?.scrollTop;
    if (history.state === null) location.replace(target.href);
    else void navigate(target.href, { history: "replace", state: history.state, sourceElement: target.link });
    const place = fragmentTarget(new URL(target.href).hash);
    if (!scroller || !place || place === scroller || !scroller.contains(place)) return;
    jumpTo(scroller, () => offsetOf(scroller, place), { from, heading: titleOf(place) });
  }, { signal });
}
