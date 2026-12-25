// "Go deeper" blocks: the two languages of a lesson hold the same ones, and what is open in one is open in the other.
// The history entry carries which are open: whoever comes back finds the page as tall as it was, and the term left
// inside a block on screen (concept-card.ts and scroll-memory.ts, which look for it once this has run).
import { fragmentTarget, offsetOf } from "../manifest/jump";
import type { PageFeature } from "../page-features";
import { keepScroll } from "../scroll-memory";

interface OpenState {
  /** The open blocks, by their place among those of one language. */
  learnOpen?: number[];
}

export function mountDeepen(root: HTMLElement): PageFeature {
  const lifecycle = new AbortController();
  const all = (locale: string) => [...root.querySelectorAll<HTMLDetailsElement>(`[data-locale="${locale}"] details[data-deepen]`)];
  const it = all("it"), en = all("en");
  const kept = (history.state as OpenState | null)?.learnOpen;
  const twinOf = (block: HTMLDetailsElement) => en[it.indexOf(block)] ?? it[en.indexOf(block)];
  const holding = (hash: string) => fragmentTarget(hash)?.closest<HTMLDetailsElement>("details[data-deepen]");
  if (Array.isArray(kept)) for (const i of kept) for (const block of [it[i], en[i]]) if (block) block.open = true;
  // A link from another page to a word or a formula inside a closed one opens it. (Closed again, it stays closed.)
  // The latest browsers do it by themselves, in the language on screen only; elsewhere the page has not moved yet.
  const led = kept === undefined && holding(location.hash);
  if (led) {
    const target = fragmentTarget(location.hash)!, scroller = root.closest<HTMLElement>("[data-page-scroller]"), closed = !led.open;
    for (const block of [led, twinOf(led)]) if (block) block.open = true;
    if (closed && scroller) keepScroll(scroller, () => (scroller.scrollTop = offsetOf(scroller, target)));
  }
  // ("toggle" does not bubble.)
  root.addEventListener("toggle", ({ target }) => {
    if (!(target instanceof HTMLDetailsElement)) return;
    const twin = twinOf(target);
    if (twin) twin.open = target.open;
    const learnOpen = it.flatMap((block, i) => (block.open ? [i] : []));
    if (history.state === null || String(learnOpen) === String((history.state as OpenState).learnOpen ?? [])) return;
    history.replaceState({ ...history.state, learnOpen } satisfies OpenState, "", undefined);
  }, { capture: true, signal: lifecycle.signal });
  // The same from a link in the page: there has to be something to go to.
  root.addEventListener("click", ({ target }) => {
    const link = target instanceof Element ? target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
    const block = link && holding(link.hash);
    if (block) block.open = true;
  }, { capture: true, signal: lifecycle.signal });
  return { root, destroy: () => lifecycle.abort() };
}
