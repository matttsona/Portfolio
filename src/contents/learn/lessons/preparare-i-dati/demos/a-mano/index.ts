// Six passengers and the distance from one of them to the others, with the columns as they are: it stops on a gap and on
// a word, and where it does not stop the price decides.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { compare, NAMES, nearest, SIX, type Which } from "../../samples";
import { type Cell, createTable } from "../../view";

const COLUMNS = ["full", "ages", "words"] as const;

export default defineDemo({
  initial: { who: "A", which: "full" },
  text: {
    it: {
      who: "Passeggero", which: "Colonne nel conto", full: "Classe, prezzo", ages: "Più l’età", words: "Più le parole",
      name: "chi", class: "classe", sex: "sesso", age: "età", fare: "prezzo", port: "porto", far: "dista", caption: "Sei passeggeri, e quanto sono lontani da quello scelto",
      man: "uomo", woman: "donna", S: "S", C: "C", Q: "Q",
      say: "Il più vicino al passeggero {who} è {near}: {sum} = {total}, e la radice è {far}. Nella somma, il prezzo conta {share} su 100.", same: "Il più vicino al passeggero {who} è {near}: classe e prezzo sono uguali, la distanza è 0.",
      none: "Nessuna distanza: di {who} manca l’età, e una differenza con niente non si può fare.", word: "Nessuna distanza: quanto fa «donna» meno «uomo»?",
    },
    en: {
      who: "Passenger", which: "Columns that count", full: "Class, price", ages: "Age too", words: "Words too",
      name: "who", class: "class", sex: "sex", age: "age", fare: "price", port: "port", far: "away", caption: "Six passengers, and how far they are from the one chosen",
      man: "man", woman: "woman", S: "S", C: "C", Q: "Q",
      say: "The nearest to passenger {who} is {near}: {sum} = {total}, and its root is {far}. In the sum, the price counts for {share} out of 100.", same: "The nearest to passenger {who} is {near}: class and price are the same, the distance is 0.",
      none: "No distance at all: {who} has no age, and a difference with nothing cannot be worked out.", word: "No distance at all: how much is “woman” minus “man”?",
    },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const who = createChoice(context, "who", { label: t("who"), options: [...NAMES].map((value) => ({ value, text: value })) });
    const which = createChoice(context, "which", { label: t("which"), options: COLUMNS.map((value) => ({ value, text: t(value) })) });
    const table = createTable([t("name"), t("class"), t("fare"), t("age"), t("sex"), t("port"), t("far")], t("caption"));
    root.append(who.element, which.element, table.element);
    return () => {
      who.update();
      which.update();
      const { who: name, which: columns } = store.get(), chosen = NAMES.indexOf(name), near = nearest(chosen, columns as Which);
      const used = (from: number, cell: Cell): Cell => (COLUMNS.indexOf(columns as "full") < from && !cell.look ? { ...cell, look: "quiet" } : cell);
      const gap: Cell = { text: "", look: "gap" };
      table.set(SIX.map((person, i) => {
        const now = compare(chosen, i, columns as Which);
        return [
          { text: NAMES[i] }, { text: String(person.class) }, { text: number(person.fare!, 2) },
          used(1, person.age === null ? gap : { text: number(person.age) }), used(2, { text: t(person.woman ? "woman" : "man") }), used(2, person.port ? { text: t(person.port) } : gap),
          i === chosen ? { text: "" } : "far" in now ? { text: number(now.far, 2), ...(i === near && { look: "new" as const }) } : { text: "?" },
        ];
      }), (i) => i === chosen);
    };
  },
  say({ store, t, number }) {
    const { who, which } = store.get(), chosen = NAMES.indexOf(who), near = nearest(chosen, which as Which);
    if (which === "words") return t("word");
    if (near === undefined) return t("none", { who });
    const now = compare(chosen, near, which as Which);
    if (!("far" in now) || !now.far) return t("same", { who, near: NAMES[near] });
    const total = now.far ** 2;
    return t("say", { who, near: NAMES[near], sum: now.parts.map((part) => number(part, 2)).join(" + "), total: number(total, 2), far: number(now.far, 2), share: number((100 * now.parts[1]) / total, 0) });
  },
  goals: { stuck: ({ who, which }) => which === "ages" && nearest(NAMES.indexOf(who), "ages") === undefined },
});
