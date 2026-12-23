// The thread between a formula, its legend, the drawing and the code: everything in the lesson with the same
// data-symbol lights up together. The mouse and the focus light a symbol while they are on it; a tap (or a
// click, or Enter on a legend entry) keeps it lit, while the demo goes on, until a second tap, another symbol or
// Escape.

export interface Symbols {
  /** The symbol lit now. */
  readonly lit: string | null;
  subscribe(listener: () => void): () => void;
}

const symbolOf = (target: EventTarget | null): string | null =>
  (target instanceof Element ? target.closest("[data-symbol]")?.getAttribute("data-symbol") : null) ?? null;

export function createSymbols(root: HTMLElement, signal: AbortSignal): Symbols {
  const listeners = new Set<() => void>();
  let hovered: string | null = null, focused: string | null = null, kept: string | null = null;
  let lit: string | null = null;

  const update = () => {
    const next = hovered ?? focused ?? kept;
    for (const el of root.querySelectorAll("button[data-symbol]")) el.setAttribute("aria-pressed", String(el.getAttribute("data-symbol") === kept));
    if (next === lit) return;
    lit = next;
    for (const el of root.querySelectorAll("[data-symbol]")) el.toggleAttribute("data-lit", lit !== null && el.getAttribute("data-symbol") === lit);
    for (const listener of [...listeners]) listener();
  };
  const options = { signal };
  root.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;
    hovered = symbolOf(event.target);
    update();
  }, options);
  root.addEventListener("pointerleave", () => {
    hovered = null;
    update();
  }, options);
  root.addEventListener("focusin", (event) => {
    // (A click focuses too: it has its own say below.)
    focused = event.target instanceof Element && event.target.matches(":focus-visible") ? symbolOf(event.target) : null;
    update();
  }, options);
  root.addEventListener("focusout", () => {
    focused = null;
    update();
  }, options);
  root.addEventListener("click", (event) => {
    const symbol = symbolOf(event.target);
    if (symbol === null) return;
    kept = symbol === kept ? null : symbol;
    update();
  }, options);
  root.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || (kept ?? focused) === null) return;
    kept = focused = null;
    update();
  }, options);
  signal.addEventListener("abort", () => listeners.clear(), { once: true });
  update();

  return {
    get lit() { return lit; },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
