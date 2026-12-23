// Shared motion helpers for the page features (story symbol, reading page, hub).
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";

export { gsap };

/** Everything animated lives under this query: reduced motion (now or later) reverts it all. */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

let easeOut: gsap.EaseFunction | undefined;

/** `--ease-out` from global.css as a GSAP ease: one curve for CSS and JS motion. */
export function cssEaseOut(): gsap.EaseFunction {
  if (!easeOut) {
    gsap.registerPlugin(CustomEase);
    const value = getComputedStyle(document.documentElement).getPropertyValue("--ease-out");
    const points = /cubic-bezier\(([^)]+)\)/.exec(value)?.[1] ?? "0.22, 1, 0.36, 1";
    easeOut = CustomEase.create("site-ease-out", points);
  }
  return easeOut;
}

/** The fixed container the manifest pages scroll in (the document itself never scrolls). */
export function scrollerOf(root: HTMLElement): HTMLElement | null {
  return root.closest<HTMLElement>("[data-page-scroller]");
}

/** Both languages are in the DOM: flipping html[lang] swaps which one has a layout box. */
export function onLanguageChange(callback: () => void): () => void {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  return () => observer.disconnect();
}
