// What the lesson's demos draw with: the list of the rules with its marks, and the facts known so far. Text of the page.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Rule } from "./model";
import { numberOf } from "./samples";
import { nameOf, ruleText } from "./words";
import "./view.css";

type Context = Pick<DemoContext<object, unknown>, "locale">;

export function element<T extends keyof HTMLElementTagNameMap>(tag: T, className = "", text = ""): HTMLElementTagNameMap[T] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}

/** `now`: the rule in use. `ready`: those that could be. `done`: those already used. */
export interface Marks {
  now?: Rule;
  ready?: readonly Rule[];
  done?: readonly Rule[];
}
/** The rules as they are read, a numbered line for each. */
export function createRules({ locale }: Context): { element: HTMLElement; update(rules: readonly Rule[], marks?: Marks): void } {
  const root = element("ol", "rules");
  let shown: readonly Rule[] = [];
  return {
    element: root,
    update(rules, { now, ready = [], done = [] } = {}) {
      if (rules !== shown) root.replaceChildren(...rules.map((rule) => {
        const item = element("li");
        item.append(element("span", "", ruleText(rule, locale)));
        return item;
      }));
      shown = rules;
      const has = (some: readonly Rule[], i: number) => some.some((rule) => numberOf(rules, rule) === i + 1);
      [...root.children].forEach((line, i) => {
        line.toggleAttribute("data-now", now !== undefined && has([now], i));
        line.toggleAttribute("data-ready", has(ready, i));
        line.toggleAttribute("data-done", has(done, i));
      });
    },
  };
}

/** What is known, in the order it came: the facts given, then the ones the rules have added. */
export function createFacts({ locale }: Context): { element: HTMLElement; update(known: readonly string[], given: number, fresh?: boolean): void } {
  const root = element("ul", "facts");
  return {
    element: root,
    update(known, given, fresh = false) {
      root.replaceChildren(...known.map((fact, i) => {
        const item = element("li", "", nameOf(fact, locale));
        item.toggleAttribute("data-added", i >= given);
        item.toggleAttribute("data-now", fresh && i === known.length - 1);
        return item;
      }));
    },
  };
}

/** A key to the marks: each with its word. */
export function createKey(entries: readonly (readonly [mark: string, word: string])[]): HTMLElement {
  const key = element("p", "demo-key marks");
  for (const [mark, word] of entries) {
    const item = element("span");
    item.append(element("i", mark), word);
    key.append(item);
  }
  return key;
}
export function button(text: string, act: () => void, signal: AbortSignal, className = ""): HTMLButtonElement {
  const el = element("button", className, text);
  el.type = "button";
  el.addEventListener("click", act, { signal });
  return el;
}
