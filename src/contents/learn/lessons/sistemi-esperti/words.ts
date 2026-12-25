// The facts of the two bases in the reader's language: as they stand in a rule, and as a question to a person. Pure.
import type { Locale } from "@/scripts/learn/kit/format";
import type { Rule } from "./model";

const FACTS: Record<Locale, Record<string, string>> = {
  it: {
    expired: "lievito scaduto", boiling: "acqua bollente", dead: "lievito morto", "flat-dough": "impasto fermo", cold: "cucina fredda", slow: "lievito lento", sticky: "impasto colloso",
    restart: "rifai con lievito nuovo", wait: "aspetta al caldo", flour: "aggiungi farina",
    flat: "ruota a terra", pumped: "gonfiata ieri", idle: "bici ferma da mesi", slip: "pedali a vuoto", often: "succede spesso", squeal: "catena che cigola", rub: "ruota che striscia", wobble: "ruota che oscilla",
    puncture: "camera bucata", off: "catena caduta", dry: "catena asciutta", bent: "ruota storta",
    patch: "metti una toppa", pump: "gonfia la ruota", gears: "fai regolare il cambio", refit: "rimetti la catena", oil: "olia la catena", straighten: "fai raddrizzare la ruota",
  },
  en: {
    expired: "yeast out of date", boiling: "boiling water", dead: "dead yeast", "flat-dough": "dough not rising", cold: "cold kitchen", slow: "slow yeast", sticky: "sticky dough",
    restart: "start again with new yeast", wait: "wait somewhere warm", flour: "add flour",
    flat: "flat tyre", pumped: "pumped up yesterday", idle: "unused for months", slip: "pedals spin freely", often: "happens often", squeal: "squealing chain", rub: "wheel rubs", wobble: "wheel wobbles",
    puncture: "punctured tube", off: "chain off", dry: "dry chain", bent: "bent wheel",
    patch: "patch the tube", pump: "pump up the tyre", gears: "get the gears adjusted", refit: "put the chain back", oil: "oil the chain", straighten: "get the wheel straightened",
  },
};
const QUESTIONS: Record<Locale, Record<string, string>> = {
  it: {
    flat: "C’è una ruota a terra?", pumped: "L’avevi gonfiata ieri?", idle: "La bici è ferma da mesi?", slip: "I pedali girano a vuoto?", often: "Succede spesso?",
    squeal: "La catena cigola?", rub: "Una ruota striscia contro il telaio?", wobble: "Girando, la ruota oscilla?",
  },
  en: {
    flat: "Is there a flat tyre?", pumped: "Did you pump it up yesterday?", idle: "Has the bicycle been unused for months?", slip: "Do the pedals spin freely?", often: "Does it happen often?",
    squeal: "Does the chain squeal?", rub: "Does a wheel rub against the frame?", wobble: "Does the wheel wobble as it turns?",
  },
};
const AND = { it: " e ", en: " and " };

export const nameOf = (fact: string, locale: Locale) => FACTS[locale][fact];
/** What to do, as a sentence starts. */
export const adviceOf = (fact: string, locale: Locale) => nameOf(fact, locale).replace(/^./, (letter) => letter.toUpperCase());
export const questionOf = (fact: string, locale: Locale) => QUESTIONS[locale][fact];
/** "ruota a terra e gonfiata ieri → camera bucata". */
export const ruleText = ({ when, then }: Rule, locale: Locale) => `${when.map((fact) => nameOf(fact, locale)).join(AND[locale])} → ${nameOf(then, locale)}`;
