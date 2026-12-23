import { gsap } from "gsap";
import { createContainerTimeline } from "./container-motion";
import { isAboutPath, isHomePath } from "../config/routes";
import { t } from "../i18n";
import { getLanguage } from "./preferences/language";

/** BACK solo nelle pagine "normali": home e /about non lo mostrano (su /about c'è la X). */
const shouldShowBack = (pathname: string): boolean => !isHomePath(pathname) && !isAboutPath(pathname);

/** Keep the live BACK control through Astro swaps; detach it only after its exit. */
export function createNavigationTransition(navbar: HTMLElement, initialPathname = location.pathname) {
  const grid = navbar.querySelector<HTMLElement>(".navbar-grid")!;
  const backSlot = navbar.querySelector<HTMLElement>(".nav-back-slot")!;
  const back = backSlot.querySelector<HTMLAnchorElement>("#nav-back")!;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let showBack = shouldShowBack(initialPathname);
  let initialized = false;
  let backTimeline!: gsap.core.Timeline;

  function finish(): void {
    if (!showBack && backTimeline.progress() === 0) back.remove();
  }

  const context = gsap.context(() => {
    backTimeline = createContainerTimeline({
      onReverseComplete: () => { if (!showBack) back.remove(); },
    })
      .fromTo(grid, { "--nav-back-progress": 0 }, { "--nav-back-progress": 1 }, 0)
      .fromTo(back, { xPercent: 100 }, { xPercent: 0 }, 0);
  }, navbar);

  function setInteractive(visible: boolean): void {
    // A retiring control stays visible during its exit but cannot steal clicks/focus.
    if (!visible && back.contains(document.activeElement)) {
      navbar.querySelector<HTMLElement>(".nav-home")?.focus({ preventScroll: true });
    }
    back.inert = !visible;
    back.tabIndex = visible ? 0 : -1;
    if (visible) back.removeAttribute("aria-hidden");
    else back.setAttribute("aria-hidden", "true");
  }

  function update(nextPathname: string, immediate = false): void {
    const nextBack = shouldShowBack(nextPathname);
    if (initialized && nextBack === showBack) return;
    initialized = true;
    showBack = nextBack;

    grid.classList.toggle("has-back", showBack);
    if (showBack && !back.isConnected) backSlot.append(back);
    back.hidden = false;
    setInteractive(showBack);
    back.setAttribute("aria-label", t("common.back", getLanguage()));

    if (immediate || reducedMotion.matches) {
      backTimeline.pause().progress(showBack ? 1 : 0, true);
    } else if (showBack) {
      backTimeline.play();
    } else {
      backTimeline.reverse();
    }
    finish();
  }

  function updateMotionPreference(): void {
    if (reducedMotion.matches) {
      backTimeline.pause().progress(showBack ? 1 : 0, true);
      finish();
    }
  }

  reducedMotion.addEventListener("change", updateMotionPreference);
  update(initialPathname, true);

  return {
    update,
    destroy(): void {
      reducedMotion.removeEventListener("change", updateMotionPreference);
      context.revert();
      // Restore usable server-style markup for a fresh controller (including HMR).
      backSlot.append(back);
      back.hidden = !showBack;
      back.inert = false;
      back.tabIndex = 0;
      back.removeAttribute("aria-hidden");
    },
  };
}
