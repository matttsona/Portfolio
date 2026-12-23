// "Go deeper" blocks: the two languages of a lesson hold the same ones, and what is open in one is open in the other.
// The history entry carries which are open: whoever comes back finds the page as tall as it was, and the term left
// inside a block on screen (concept-card.ts and scroll-memory.ts, which look for it once this has run).
import type { PageFeature } from "../page-features";

interface OpenState {
  /** The open blocks, by their place among those of one language. */
  learnOpen?: number[];
}

export function mountDeepen(root: HTMLElement): PageFeature {
  const lifecycle = new AbortController();
  const all = (locale: string) => [...root.querySelectorAll<HTMLDetailsElement>(`[data-locale="${locale}"] details[data-deepen]`)];
  const it = all("it"), en = all("en");
  const kept = (history.state as OpenState | null)?.learnOpen;
  if (Array.isArray(kept)) for (const i of kept) for (const block of [it[i], en[i]]) if (block) block.open = true;
  // ("toggle" does not bubble.)
  root.addEventListener("toggle", ({ target }) => {
    if (!(target instanceof HTMLDetailsElement)) return;
    const twin = en[it.indexOf(target)] ?? it[en.indexOf(target)];
    if (twin) twin.open = target.open;
    const learnOpen = it.flatMap((block, i) => (block.open ? [i] : []));
    if (history.state === null || String(learnOpen) === String((history.state as OpenState).learnOpen ?? [])) return;
    history.replaceState({ ...history.state, learnOpen } satisfies OpenState, "", undefined);
  }, { capture: true, signal: lifecycle.signal });
  // A link to a word inside a closed one: there has to be something to go to. (The latest browsers do it by themselves.)
  root.addEventListener("click", ({ target }) => {
    const link = target instanceof Element ? target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
    const block = link && document.getElementById(decodeURIComponent(link.hash.slice(1)))?.closest<HTMLDetailsElement>("details[data-deepen]");
    if (block) block.open = true;
  }, { capture: true, signal: lifecycle.signal });
  return { root, destroy: () => lifecycle.abort() };
}
