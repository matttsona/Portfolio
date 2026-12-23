// "Ask the AI" (AskAi.astro): the question typed joins the text on the page, and a click copies that text while the
// link opens the chat in a new tab. Nothing is sent from here.
import type { PageFeature } from "../page-features";

export function mountAskAi(root: HTMLElement): PageFeature {
  const lifecycle = new AbortController(), { signal } = lifecycle;
  const question = root.querySelector<HTMLTextAreaElement>("[data-ask-question]")!;
  const say = (which?: "done" | "failed") => {
    for (const status of root.querySelectorAll<HTMLElement>("[data-ask-status]")) status.hidden = status.dataset.askStatus !== which;
  };
  const write = () => {
    say();
    const text = question.value.trim();
    for (const typed of root.querySelectorAll<HTMLElement>("[data-ask-typed]")) typed.textContent = text && `\n${typed.dataset.askTyped}${text}`;
  };
  question.addEventListener("input", write, { signal });
  // (The browser may have kept what was typed, across a reload.)
  write();

  root.querySelector("[data-ask-go]")!.addEventListener("click", () => {
    const shown = [...root.querySelectorAll<HTMLElement>("[data-ask-prompt]")].find((prompt) => prompt.getClientRects().length > 0);
    if (!shown) return;
    say();
    // (No clipboard outside https, and it can be refused.)
    Promise.resolve(navigator.clipboard?.writeText(shown.textContent ?? "") ?? Promise.reject()).then(
      () => signal.aborted || say("done"),
      () => signal.aborted || say("failed"),
    );
  }, { signal });
  return { root, destroy: () => lifecycle.abort() };
}
