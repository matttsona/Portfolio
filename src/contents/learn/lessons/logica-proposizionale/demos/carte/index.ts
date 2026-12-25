// Wason's four cards: which ones have to be turned over to know whether the rule is broken? With what people picked.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { backs, type Card, CARDS, needed, picked, STUDY } from "../../samples";
import { button, element, listOf } from "../../view";

const chosenOf = (chosen: string) => (chosen ? chosen.split(",") : []) as Card[];

export default defineDemo({
  initial: { version: "letters", backs: "covered", chosen: "" },
  text: {
    it: {
      version: "Regola", letters: "Lettere", journeys: "Viaggi", ruleLetters: "Se da un lato c’è una D, dall’altro c’è un 3.", ruleJourneys: "Se vado a Manchester, viaggio in auto.",
      backs: "Dietro", covered: "Coperto", open: "Casi possibili", holds: "regge", broken: "rotta", and: "e",
      letters_p: "D", letters_notP: "K", letters_q: "3", letters_notQ: "7", journeys_p: "Manchester", journeys_notP: "Leeds", journeys_q: "Auto", journeys_notQ: "Treno",
      letters_yesP: "una D", letters_noP: "un’altra lettera", letters_yesQ: "un 3", letters_noQ: "un altro numero", journeys_yesP: "Manchester", journeys_noP: "un’altra città", journeys_yesQ: "auto", journeys_noQ: "altro mezzo",
      none: "Tocca le carte da girare. Quelle che non servono lasciale coperte.", one: "Giri solo {list}.", many: "Giri {list}.",
      study: " Negli esperimenti hanno risposto così {n} persone su {all}.", others: " Negli esperimenti questa risposta è fra le «altre»: {n} persone su {all}.", journeyStudy: " Con i viaggi la risposta giusta l’hanno data {right} persone su {people}.",
    },
    en: {
      version: "Rule", letters: "Letters", journeys: "Journeys", ruleLetters: "If there is a D on one side, there is a 3 on the other.", ruleJourneys: "If I go to Manchester, I travel by car.",
      backs: "Backs", covered: "Covered", open: "Possible cases", holds: "it holds", broken: "broken", and: "and",
      letters_p: "D", letters_notP: "K", letters_q: "3", letters_notQ: "7", journeys_p: "Manchester", journeys_notP: "Leeds", journeys_q: "Car", journeys_notQ: "Train",
      letters_yesP: "a D", letters_noP: "another letter", letters_yesQ: "a 3", letters_noQ: "another number", journeys_yesP: "Manchester", journeys_noP: "another town", journeys_yesQ: "car", journeys_noQ: "something else",
      none: "Touch the cards to turn over. Leave the ones you do not need.", one: "You turn over only {list}.", many: "You turn over {list}.",
      study: " In the experiments {n} people out of {all} gave this answer.", others: " In the experiments this answer is among the “others”: {n} people out of {all}.", journeyStudy: " With the journeys, {right} people out of {people} gave the right answer.",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    const version = createChoice(context, "version", { label: t("version"), options: (["letters", "journeys"] as const).map((value) => ({ value, text: t(value) })) });
    const back = createChoice(context, "backs", { label: t("backs"), options: (["covered", "open"] as const).map((value) => ({ value, text: t(value) })) });
    const rule = element("p", "rule"), table = element("div", "cards");
    const cards = CARDS.map((card) => {
      const el = button(context, "card", () => {
        const now = chosenOf(store.get().chosen);
        store.set({ chosen: CARDS.filter((other) => (other === card) !== now.includes(other)).join() });
      });
      const face = element("span", "face"), sides = element("span", "sides");
      el.append(face, sides);
      return { card, el, face, sides };
    });
    table.append(...cards.map(({ el }) => el));
    root.append(version.element, rule, table, back.element);
    return () => {
      const { version: which, backs: seen, chosen } = store.get(), kind = which as "letters" | "journeys", now = chosenOf(chosen);
      version.update();
      back.update();
      rule.textContent = t(kind === "letters" ? "ruleLetters" : "ruleJourneys");
      for (const { card, el, face, sides } of cards) {
        el.setAttribute("aria-pressed", String(now.includes(card)));
        face.textContent = t(`${kind}_${card}`);
        const other = card.toLowerCase().endsWith("p") ? "Q" : "P";
        sides.replaceChildren(...(seen === "open" ? backs(card).map(({ hidden, holds }) => {
          const line = element("span", holds ? "" : "broken", `${t(`${kind}_${hidden ? "yes" : "no"}${other}`)}: ${t(holds ? "holds" : "broken")}`);
          return line;
        }) : []));
      }
    };
  },
  say({ store, t }) {
    const { version, chosen } = store.get(), now = chosenOf(chosen), kind = version as "letters" | "journeys";
    if (!now.length) return t("none");
    const said = t(now.length > 1 ? "many" : "one", { list: listOf(now.map((card) => t(`${kind}_${card}`)), t("and")) });
    if (kind === "journeys") return said + t("journeyStudy", STUDY.versions.journeys);
    const people = picked(now);
    return said + t(people === null ? "others" : "study", { n: people ?? STUDY.others, all: STUDY.people });
  },
  goals: { needed: ({ chosen }) => CARDS.every((card) => needed(card) === chosenOf(chosen).includes(card)) },
});
