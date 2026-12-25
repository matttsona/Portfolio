import { settlePage } from "../manifest/jump";
import { heldEntry, holdLook } from "../learn/place";
import { isMessageKey, t, translatedAttributes, type Locale } from "@/i18n";

export function getLanguage(): Locale {
  return document.documentElement.lang === "en" ? "en" : "it";
}

/** Prepare the incoming document too, before a route change paints it. */
export function applyLanguage(target: Document, locale: Locale): void {
  target.documentElement.lang = locale;
  target.querySelectorAll<HTMLElement>("[data-i18n]").forEach((element) => {
    const key = element.dataset.i18n;
    if (key && isMessageKey(key)) element.textContent = t(key, locale);
  });
  for (const attribute of translatedAttributes) {
    const binding = `data-i18n-${attribute}`;
    target.querySelectorAll(`[${binding}]`).forEach((element) => {
      const key = element.getAttribute(binding);
      if (key && isMessageKey(key)) element.setAttribute(attribute, t(key, locale));
    });
  }
  // Words of one page only, which are not in the dictionaries (Layout.astro).
  target.querySelectorAll<HTMLElement>("head [data-own-it]").forEach((element) => {
    const text = (locale === "en" ? element.dataset.ownEn : element.dataset.ownIt) ?? "";
    if (element.localName === "meta") element.setAttribute("content", text);
    else element.textContent = text;
  });
  target.querySelectorAll<HTMLElement>("[data-language]").forEach((element) => {
    element.classList.toggle("active", element.dataset.language === locale);
  });
  target.querySelector(".language-control")?.setAttribute("lang", locale === "it" ? "en" : "it");
}

/**
 * Reading pages: the two languages have different heights, so chapters above the
 * viewport move when the language flips. Keep the first visible chapter where it was.
 * (A lesson keeps its own place, and the glossary the word one is on: learn/place.ts.)
 */
function chapterAnchor(): { element: HTMLElement; top: number; twin?: () => HTMLElement } | null {
  const scroller = document.querySelector<HTMLElement>("[data-page-scroller]");
  if (scroller?.querySelector("[data-lookup]")) {
    const held = heldEntry(scroller);
    return held && { ...held, top: held.element.getBoundingClientRect().top };
  }
  const edge = scroller?.getBoundingClientRect().top ?? document.querySelector(".navbar-grid")?.getBoundingClientRect().bottom ?? 0;
  const fold = edge + 24;
  for (const element of document.querySelectorAll<HTMLElement>("[data-chapter-n]")) {
    const { top, bottom } = element.getBoundingClientRect();
    if (bottom > fold) return { element, top };
  }
  return null;
}

/** Scrollers with native anchoring suspended: their own inline value, and the switches still pending. */
const suspendedAnchoring = new WeakMap<HTMLElement, { previous: string; pending: number }>();

/**
 * The manual anchor below must be the only one. Mobile WebKit also runs native scroll anchoring
 * on the page scroller and applies it a frame later, on top of ours (twice the jump; seen once
 * the hidden About panel joined every page). Off for the switch, back after that frame; quick
 * switches overlap, so the value saved is the first one and the last switch puts it back.
 * Returns what ends it.
 */
function suspendNativeAnchoring(scroller: HTMLElement): () => void {
  let suspension = suspendedAnchoring.get(scroller);
  if (!suspension) {
    suspension = { previous: scroller.style.overflowAnchor, pending: 0 };
    suspendedAnchoring.set(scroller, suspension);
    scroller.style.overflowAnchor = "none";
  }
  const current = suspension;
  current.pending += 1;
  return () => {
    current.pending -= 1;
    if (current.pending > 0) return;
    scroller.style.overflowAnchor = current.previous;
    suspendedAnchoring.delete(scroller);
  };
}

export function setLanguage(locale: Locale): void {
  settlePage();
  const scroller = document.querySelector<HTMLElement>("[data-page-scroller]");
  const lesson = scroller?.querySelector("[data-learn]"), hold = lesson && scroller && holdLook(scroller, getLanguage());
  const anchor = lesson ? null : chapterAnchor();
  const resume = scroller && (anchor || hold) ? suspendNativeAnchoring(scroller) : () => {};
  applyLanguage(document, locale);
  if (hold) hold(locale, resume);
  if (anchor) {
    requestAnimationFrame(() => requestAnimationFrame(resume));
    const delta = (anchor.twin?.() ?? anchor.element).getBoundingClientRect().top - anchor.top;
    if (scroller) scroller.scrollTop += delta;
    else window.scrollBy(0, delta);
  }
  try {
    localStorage.setItem("portfolio-language", locale);
  } catch {
    // DOM state still survives client navigation.
  }
  const announcement = document.querySelector("#language-announcement");
  if (announcement) announcement.textContent = t("common.language.changed", locale);
}
