// Two terms matched piece by piece: what is equal, what a variable takes, where it stops.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { match, variablesOf, type Pair } from "../../model";
import { readTerm } from "../../parse";
import { fromLanguage, inLanguage } from "../../program";
import { createSelect, element, settled, written } from "../../view";

const PAIRS = [
  ["sfocia(X, po)", "sfocia(adda, po)"],
  ["sfocia(X, po)", "sfocia(po, adriatico)"],
  ["sfocia(X, Y)", "sfocia(serio, adda)"],
  ["sfocia(X, X)", "sfocia(adda, po)"],
  ["sfocia(adda, po)", "arriva(adda, po)"],
  ["arriva(brembo, Z)", "arriva(X, adriatico)"],
  ["data(X, mese(dicembre))", "data(giorno(23), Y)"],
];
const OWN = "own";

export default defineDemo({
  initial: { pair: "0", left: PAIRS[0][0], right: PAIRS[0][1] },
  text: {
    it: {
      pair: "Coppia", own: "La tua", left: "A sinistra", right: "A destra", and: " e ",
      bad: "Scrivi un nome minuscolo con i suoi argomenti fra parentesi, per esempio sfocia(X, po).",
      open: "Stesso nome, {a}, e stesso numero di argomenti, {n}. Si confrontano gli argomenti, uno per uno.",
      same: "{a} e {b} sono uguali.", fixed: "{name} è una variabile ancora libera: da qui in poi vale {value}.",
      different: "{a} e {b} sono diversi, e nessuno dei due è una variabile. Non combaciano.", length: "{a} e {b} non hanno lo stesso nome o lo stesso numero di argomenti. Non combaciano.",
      circle: "{a} dovrebbe valere {b}, che contiene {a}: non finirebbe mai. Non combaciano.", end: " Finito: combaciano, con {all}.", endPlain: " Finito: combaciano.",
    },
    en: {
      pair: "Pair", own: "Your own", left: "On the left", right: "On the right", and: " and ",
      bad: "Write a name in lower case with its arguments in brackets, such as flows(X, po).",
      open: "Same name, {a}, and same number of arguments, {n}. The arguments are compared one by one.",
      same: "{a} and {b} are equal.", fixed: "{name} is a variable that is still free: from here on it stands for {value}.",
      different: "{a} and {b} are different, and neither is a variable. They do not match.", length: "{a} and {b} do not have the same name or the same number of arguments. They do not match.",
      circle: "{a} would have to stand for {b}, which holds {a}: it would never end. They do not match.", end: " Done: they match, with {all}.", endPlain: " Done: they match.",
    },
  },
  steps: { run: ({ left, right }) => match(readTerm(left), readTerm(right), {}), inputs: ["left", "right"], interval: 1800 },
  mount(root, context) {
    const { store, stepper, t, signal, locale } = context;
    const select = element("label", "rule-select"), choices = element("select");
    select.append(element("span", "", t("pair")), choices);
    choices.append(...PAIRS.map(([a, b], i) => Object.assign(element("option", "", inLanguage(`${a}${t("and")}${b}`, locale)), { value: String(i) })), Object.assign(element("option", "", t("own")), { value: OWN }));
    choices.addEventListener("change", () => {
      const pair = PAIRS[Number(choices.value)];
      store.set(pair ? { pair: choices.value, left: pair[0], right: pair[1] } : { pair: OWN });
    }, { signal });
    const problem = element("p", "rule-problem");
    problem.setAttribute("role", "status");
    const fields = (["left", "right"] as const).map((side) => {
      const label = element("label", "rule-field"), input = element("input");
      Object.assign(input, { type: "text", maxLength: 40, autocomplete: "off", spellcheck: false });
      input.setAttribute("autocapitalize", "off");
      label.append(element("span", "", t(side)), input);
      input.addEventListener("input", () => {
        let good = true;
        try {
          const text = fromLanguage(input.value, locale);
          readTerm(text);
          store.set({ pair: OWN, [side]: text });
        } catch {
          good = false;
        }
        input.setAttribute("aria-invalid", String(!good));
        problem.textContent = good ? "" : t("bad");
      }, { signal });
      return { side, label, input };
    });
    const list = element("ol", "compare");
    root.append(select, ...fields.map(({ label }) => label), problem, list);
    return () => {
      choices.value = store.get().pair;
      for (const { side, input } of fields) {
        const text = inLanguage(store.get()[side], locale);
        if (document.activeElement !== input && input.value !== text) {
          input.value = text;
          input.setAttribute("aria-invalid", "false");
          problem.textContent = "";
        }
      }
      list.replaceChildren(...Array.from({ length: stepper.index + 1 }, (_, i) => {
        const { left, right, result } = stepper.at(i)!, row = element("li"), pair = element("span", "pair");
        pair.append(element("code", "", written(context, left)), element("code", "", written(context, right)));
        row.append(pair, element("b", "", result === "different" || result === "circle" ? "✗" : "✓"));
        row.toggleAttribute("data-now", i === stepper.index);
        return row;
      }));
    };
  },
  say(context) {
    const { store, stepper, t } = context, { left, right, result, known } = stepper.current as Pair;
    const [a, b] = [left, right].map((term) => written(context, term));
    if (result === "open") return t("open", { a: written(context, { name: left.name, args: [] }), n: left.args.length });
    if (result === "different") return t(left.args.length || right.args.length ? "length" : "different", { a, b });
    const [name, value] = right.variable && result !== "same" ? [b, a] : [a, b];
    if (result === "circle") return t("circle", { a: name, b: value });
    const what = result === "same" ? t("same", { a, b }) : t("fixed", { name, value });
    if (!stepper.done) return what;
    const names = variablesOf([readTerm(store.get().left), readTerm(store.get().right)]).filter((each) => Object.hasOwn(known, each));
    return what + (names.length ? t("end", { all: settled(context, names.map((each) => [each, known[each]])) }) : t("endPlain"));
  },
});
