// The concept cards of a lesson (Concept.astro, ConceptCard.astro). The browser opens and closes them (popover); here
// each is put beside the term that opened it, follows it on scroll, and gives the focus back.
//
// The way to the concept's own lesson and back: the entry it opens carries where the reader came from, and shows
// "Back to …" there; that is a step back in history, so scroll-memory.ts returns to the exact place. The entry left
// carries which term it was, and it has the focus again (inside a "Go deeper" block, which deepen.ts has opened).
import { navigate } from "astro:transitions/client";
import { scrollerOf } from "../manifest/motion";
import type { PageFeature } from "../page-features";

/** Between a term and its card, and between the card and the edges (px). */
const GAP = 8;

interface Origin {
  url: string;
  it: string;
  en: string;
}
interface CourseState {
  /** On the lesson a card led to. */
  learnFrom?: Origin;
  /** On the lesson it was opened in: the term's place among the page's terms. */
  learnTerm?: number;
}
const isPlain = (event: MouseEvent) => event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

export function mountConceptCards(root: HTMLElement): PageFeature {
  const lifecycle = new AbortController(), { signal } = lifecycle;
  const scroller = scrollerOf(root);
  const terms = [...root.querySelectorAll<HTMLElement>(".concept[popovertarget]")];
  /** The term last pressed, and the card open beside it. */
  let term: HTMLElement | undefined;
  let card: HTMLElement | undefined;

  function place(): void {
    if (!card || !term || !scroller) return;
    const view = scroller.getBoundingClientRect(), box = term.getClientRects()[0];
    // Scrolled away, or in the language that has just been left.
    if (!box || box.bottom < view.top || box.top > view.bottom) return card.hidePopover();
    const { offsetWidth: width, offsetHeight: height } = card;
    const under = box.bottom + GAP, over = box.top - GAP - height;
    const top = under + height + GAP <= innerHeight || over < view.top ? under : over;
    const left = Math.max(view.left + GAP, Math.min(view.right - GAP - width, box.left));
    Object.assign(card.style, { inset: "auto", margin: "0", left: `${Math.round(left)}px`, top: `${Math.round(Math.max(GAP, Math.min(innerHeight - GAP - height, top)))}px` });
  }

  root.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    term = target?.closest<HTMLElement>(".concept[popovertarget]") ?? term;
    const link = target?.closest<HTMLAnchorElement>("a[data-concept-link]");
    if (!link || !term || !isPlain(event) || history.state === null) return;
    event.preventDefault();
    const { titleIt = "", titleEn = "" } = root.dataset;
    history.replaceState({ ...history.state, learnTerm: terms.indexOf(term) } satisfies CourseState, "", undefined);
    void navigate(link.href, { state: { learnFrom: { url: location.pathname, it: titleIt, en: titleEn } } satisfies CourseState, sourceElement: link });
  }, { capture: true, signal });

  // ("toggle" does not bubble.)
  root.addEventListener("toggle", (event) => {
    const target = event.target as HTMLElement;
    if (!target.matches("[data-concept-card]")) return;
    if ((event as ToggleEvent).newState === "open") {
      card = target;
      place();
      card.focus({ preventScroll: true });
      return;
    }
    if (card === target) card = undefined;
    // Unless the reader has gone on to something else.
    const now = document.activeElement;
    if (!card && (!now || now === document.body || now === scroller || target.contains(now))) term?.focus({ preventScroll: true });
  }, { capture: true, signal });
  scroller?.addEventListener("scroll", place, { passive: true, signal });
  window.addEventListener("resize", place, { signal });

  const state = history.state as CourseState | null;
  const back = root.querySelector<HTMLAnchorElement>("[data-return]");
  if (state?.learnFrom && back) {
    const { learnFrom } = state;
    back.href = learnFrom.url;
    for (const title of back.querySelectorAll<HTMLElement>("[data-return-title]")) title.textContent = title.dataset.returnTitle === "en" ? learnFrom.en : learnFrom.it;
    back.hidden = false;
    back.addEventListener("click", (event) => {
      if (!isPlain(event)) return;
      event.preventDefault();
      history.back();
    }, { signal });
  }
  if (state?.learnTerm !== undefined) {
    terms[state.learnTerm]?.focus({ preventScroll: true });
    const { learnTerm: _, ...rest } = history.state;
    history.replaceState(rest, "", undefined);
  }
  return { root, destroy: () => lifecycle.abort() };
}
