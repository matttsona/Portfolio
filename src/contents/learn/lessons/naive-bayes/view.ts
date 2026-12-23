// What the lesson's demos draw with: the bar from "good" to "spam", words to turn on and off, rows of a calculation,
// and the pushes of the words, one side or the other.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import "./view.css";

type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

export function element(tag: string, className = "", text = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
/** "87,5%"; what is not quite nothing or everything is not written as if it were. */
export function percent({ number }: Pick<Context, "number">, share: number): string {
  const value = 100 * share;
  if (value > 0 && value < 0.01) return `< ${number(0.01)}%`;
  if (value < 100 && value > 99.99) return `> ${number(99.99)}%`;
  return `${number(value, value < 1 || value > 99 ? 2 : 1)}%`;
}
/** A ratio, with as many decimals as its size deserves. */
export const times = ({ number }: Pick<Context, "number">, value: number) => number(value, value >= 100 ? 0 : value >= 10 ? 1 : value >= 1 ? 2 : value >= 0.01 ? 3 : undefined);
/** "+4,35", "−2,51" */
export const signed = ({ number }: Pick<Context, "number">, value: number) => (value > 0 ? "+" : "") + number(value, 2);

/** How probable spam is: a bar from 0 to 1, half marked. Null: there is no answer. */
export function createVerdict(context: Context, names: { good: string; spam: string; none: string }): { element: HTMLElement; update(share: number | null): void } {
  const box = element("div", "verdict"), ends = element("p", "ends"), bar = element("i"), value = element("b");
  ends.append(element("span", "", names.good), value, element("span", "", names.spam));
  box.append(ends, bar);
  return {
    element: box,
    update(share) {
      box.toggleAttribute("data-none", share === null);
      bar.style.setProperty("--value", String(100 * (share ?? 0)));
      value.textContent = share === null ? names.none : `${names.spam}: ${percent(context, share)}`;
    },
  };
}

/** Words that are in the message or not, to turn on and off. */
export function createWords(signal: AbortSignal, label: string, words: readonly { word: string; note: string }[], turn: (word: string) => void): { element: HTMLElement; update(on: readonly string[]): void } {
  const box = element("div", "words");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", label);
  const buttons = words.map(({ word, note }) => {
    const button = element("button") as HTMLButtonElement;
    button.type = "button";
    button.append(element("span", "", word), element("small", "", note));
    button.addEventListener("click", () => turn(word), { signal });
    box.append(button);
    return { word, button };
  });
  return { element: box, update: (on) => buttons.forEach(({ word, button }) => button.setAttribute("aria-pressed", String(on.includes(word)))) };
}

/** Lines of a calculation, the last one strong if asked. Rows that are not there yet keep their place. */
export function createRows(columns: number): { element: HTMLElement; update(rows: readonly (readonly string[])[], total?: number, strong?: boolean): void } {
  const box = element("div", "rows");
  box.style.setProperty("--columns", String(columns));
  return {
    element: box,
    update(rows, total = rows.length, strong = true) {
      box.replaceChildren(...Array.from({ length: total }, (_, i) => {
        const line = element("p", strong && i === rows.length - 1 ? "last" : "");
        line.append(...(rows[i] ?? Array(columns).fill("\u00a0")).map((text: string) => element("span", "", text)));
        return line;
      }));
    },
  };
}

/** Who pushes most: to the left towards "good", to the right towards "spam". */
export function createPushes(context: Context): { element: HTMLElement; update(pushes: readonly { name: string; push: number }[]): void } {
  const box = element("div", "pushes");
  return {
    element: box,
    update(pushes) {
      const most = Math.max(4, ...pushes.map(({ push }) => Math.abs(push)));
      box.replaceChildren(...pushes.flatMap(({ name, push }) => {
        const bar = element("i", push < 0 ? "good" : "spam");
        bar.style.setProperty("--value", String((50 * Math.abs(push)) / most));
        return [element("span", "", name), bar, element("b", "", signed(context, push))];
      }));
    },
  };
}
