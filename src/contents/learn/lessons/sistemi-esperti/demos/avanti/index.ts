// Forwards: from the facts to whatever the rules can draw from them. One engine, two bases.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { forward, type Rule } from "../../model";
import { BASES, type BaseName, numberOf } from "../../samples";
import { createFacts, createKey, createRules, element } from "../../view";
import { nameOf } from "../../words";

type State = { base: string; start: string };
const baseOf = ({ base }: Readonly<State>) => BASES[base as BaseName];
const factsOf = (state: Readonly<State>): string[] => baseOf(state).cases[Number(state.start)];

export default defineDemo({
  initial: { base: "bread", start: "0" } as State,
  text: {
    it: {
      base: "Base", bread: "Il pane", bike: "La bici", start: "Fatti di partenza", first: "Caso 1", second: "Caso 2", facts: "Che cosa sa", rules: "Regole",
      now: "la regola scelta", ready: "si può usare", done: "già usata",
      one: "Si può usare solo la regola {n}. Aggiungerà «{fact}».", many: "Si possono usare le regole {list}. Il motore prende la prima scritta, la {n}: aggiungerà «{fact}».", over: "Nessuna regola aggiunge altro. Il motore si ferma: da {given} fatti è arrivato a {all}.",
    },
    en: {
      base: "Base", bread: "The bread", bike: "The bicycle", start: "Facts to start from", first: "Case 1", second: "Case 2", facts: "What it knows", rules: "Rules",
      now: "the rule chosen", ready: "can be used", done: "already used",
      one: "Only rule {n} can be used. It will add “{fact}”.", many: "Rules {list} can be used. The engine takes the first one written, number {n}: it will add “{fact}”.", over: "No rule adds anything else. The engine stops: from {given} facts it has got to {all}.",
    },
  },
  steps: { run: (state) => forward(baseOf(state).rules, factsOf(state)), interval: 2600 },
  mount(root, context) {
    const { store, stepper, t, more } = context;
    const base = createChoice(context, "base", { label: t("base"), options: (["bread", "bike"] as const).map((value) => ({ value, text: t(value) })) });
    const start = createChoice(context, "start", { label: t("start"), options: [{ value: "0", text: t("first") }, { value: "1", text: t("second") }] });
    const picks = element("div", "picks"), desk = element("div", "desk"), left = element("div"), right = element("div");
    const facts = createFacts(context), rules = createRules(context);
    picks.append(base.element, start.element);
    right.append(element("p", "over", t("facts")), facts.element);
    left.append(element("p", "over", t("rules")), rules.element);
    desk.append(right, left);
    root.append(picks, desk);
    more.append(createKey([["now", t("now")], ["ready", t("ready")], ["done", "✓ " + t("done")]]));
    return () => {
      const state = store.get(), { known, ready } = stepper.current, all: Rule[] = baseOf(state).rules, given = factsOf(state).length;
      base.update();
      start.update();
      facts.update(known, given, stepper.index > 0);
      rules.update(all, { now: ready[0], ready, done: Array.from({ length: stepper.index }, (_, i) => stepper.at(i)!.ready[0]) });
    };
  },
  say({ store, stepper, t, locale }) {
    const state = store.get(), { known, ready } = stepper.current, rules: Rule[] = baseOf(state).rules;
    if (!ready.length) return t("over", { given: factsOf(state).length, all: known.length });
    const lines = ready.map((rule) => numberOf(rules, rule));
    return t(lines.length > 1 ? "many" : "one", { n: lines[0], list: new Intl.ListFormat(locale).format(lines.map(String)), fact: nameOf(ready[0].then, locale) });
  },
});
