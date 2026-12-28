// The exercises (Exercise.astro). An exercise is in the page once for each language, under one id: whatever is
// answered in one is in the other, an option by its id. Each version then judges the answer by its own solution.
// Checked here, in the page; nothing is sent, and what is kept is only which ones were answered right (../progress.ts).
import { SOLVED } from "./exercise-event";
import { isNear, readingsOf } from "./format";
import { endVerdict, playVerdict } from "./verdict-motion";

/** Is a demo's goal reached now? And what tells of its next changes. Fails if there is no such demo or goal. */
export type Goal = (demo: string, goal: string) => Promise<{ reached: boolean; onChange: (listener: () => void) => () => void }>;
type Verdict = "right" | "wrong" | "empty" | "broken";

export function bindExercises(root: HTMLElement, askGoal: Goal, onError: (error: unknown) => void, signal: AbortSignal): void {
  const forms = [...root.querySelectorAll<HTMLFormElement>("form[data-exercise]")];
  const options = { signal };
  const twins = (form: HTMLFormElement) => forms.filter((other) => other.dataset.exercise === form.dataset.exercise);
  const choices = (form: HTMLFormElement) => [...form.querySelectorAll<HTMLInputElement>("input[type=radio]")];
  const field = (form: HTMLFormElement) => form.querySelector<HTMLInputElement>("input[data-answer]");
  /** The demo's next change makes a goal's verdict old. */
  const waits = new Map<HTMLFormElement, () => void>();
  signal.addEventListener("abort", () => {
    waits.forEach((stop) => stop());
    forms.forEach(endVerdict);
  }, { once: true });

  /** What the reader is told, or nothing: an answer being changed has not been judged. */
  function tell(form: HTMLFormElement, verdict: Verdict | null): void {
    const choice = choices(form).find((input) => input.checked)?.value;
    const judged = verdict === "right" || verdict === "wrong";
    if (!judged) endVerdict(form);
    // The colours follow it (Exercise.astro).
    if (judged) form.dataset.result = verdict;
    else delete form.dataset.result;
    for (const el of form.querySelectorAll<HTMLElement>("[data-verdict]")) el.hidden = el.dataset.verdict !== verdict;
    for (const el of form.querySelectorAll<HTMLElement>("[data-why]")) el.hidden = !judged || el.dataset.why !== choice;
    for (const el of form.querySelectorAll("[data-explain]")) el.toggleAttribute("data-waiting", !judged);
  }
  /** What the reader answered, where the page shows it. */
  const answerOf = (form: HTMLFormElement) =>
    form.querySelector<HTMLElement>(form.dataset.kind === "choice" ? ".option:has(input:checked)" : form.dataset.kind === "number" ? ".entry" : ".act");
  function mirror(form: HTMLFormElement): void {
    const choice = choices(form).find((input) => input.checked)?.value;
    for (const twin of twins(form)) {
      if (twin === form || twin.dataset.kind !== form.dataset.kind) continue;
      for (const input of choices(twin)) input.checked = input.value === choice;
      const text = form.dataset.kind === "number" ? field(twin) : null;
      if (text) text.value = field(form)!.value;
    }
  }
  async function judge(form: HTMLFormElement): Promise<Verdict> {
    const { kind, solution, tolerance, demoId, goal } = form.dataset;
    if (kind === "choice") {
      const chosen = choices(form).find((input) => input.checked);
      return !chosen ? "empty" : chosen.dataset.answer === "right" ? "right" : "wrong";
    }
    if (kind === "number") {
      const meant = readingsOf(field(form)!.value);
      return !meant.length ? "empty" : meant.some((value) => isNear(value, Number(solution), Number(tolerance))) ? "right" : "wrong";
    }
    try {
      const { reached, onChange } = await askGoal(demoId!, goal!);
      waits.get(form)?.();
      if (!signal.aborted) waits.set(form, onChange(() => tell(form, null)));
      return reached ? "right" : "wrong";
    } catch (error) {
      onError(error);
      return "broken";
    }
  }

  for (const form of forms) {
    form.addEventListener("input", () => {
      mirror(form);
      for (const twin of twins(form)) tell(twin, null);
    }, options);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      for (const twin of twins(form)) void judge(twin).then((verdict) => {
        if (signal.aborted) return;
        const { height } = form.getBoundingClientRect();
        tell(twin, verdict);
        if (twin === form && verdict === "right") form.dispatchEvent(new Event(SOLVED, { bubbles: true }));
        // (The other language gets the result, and nothing to watch.)
        if (twin === form && height && (verdict === "right" || verdict === "wrong")) playVerdict(form, verdict, answerOf(form), height);
      });
    }, options);
    for (const el of form.querySelectorAll<HTMLInputElement | HTMLButtonElement>("input, button")) el.disabled = false;
  }
}
