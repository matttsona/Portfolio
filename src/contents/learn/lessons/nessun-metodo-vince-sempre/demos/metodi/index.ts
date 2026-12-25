// Four methods against the eight worlds, one world at a time: a full square for each kind guessed.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { ANSWERS, hits, NAMES, WORLDS } from "../../samples";
import { createLabelKey, createLabels, element, words } from "../../view";

const totals = (worlds: number) => NAMES.map((name) => WORLDS.slice(0, worlds).reduce((total, world) => total + hits(ANSWERS[name], world), 0));

export default defineDemo({
  initial: {},
  text: {
    it: { ...words.it, hit: "indovinato", worlds: "Gli otto mondi", total: "giuste", start: "Le risposte dei quattro metodi sono accanto al nome. Ora arrivano i mondi.", step: "Mondo {n} di 8. Totale finora: il più simile {near}, una soglia {cut}, la più comune {common}, al contrario {opposite}.", end: "Dopo otto mondi sono tutti a {near} su 24: metà delle risposte. Nessuno ha vinto." },
    en: { ...words.en, hit: "guessed", worlds: "The eight worlds", total: "right", start: "The answers of the four methods are next to their names. Now come the worlds.", step: "World {n} of 8. Total so far: most alike {near}, a threshold {cut}, most common {common}, the opposite {opposite}.", end: "After eight worlds they are all at {near} out of 24: half of the answers. Nobody has won." },
  },
  steps: {
    *run() {
      for (let worlds = 0; worlds <= WORLDS.length; worlds++) yield worlds;
    },
    inputs: [],
    interval: 1300,
  },
  mount(root, { stepper, locale, t }) {
    const table = element("div", "contest"), head = element("div", "worlds");
    head.append(...WORLDS.map((world) => createLabels(world)));
    table.append(element("span", "name", t("worlds")), head, element("span", "total", t("total")));
    const rows = NAMES.map((name) => {
      const title = element("span", "name", t(name)), cells = element("div", "cells"), total = element("b", "total");
      title.append(createLabels(ANSWERS[name]));
      table.append(title, cells, total);
      return { name, cells, total };
    });
    const key = createLabelKey(locale), guessed = element("span", "hits");
    guessed.append(element("i", "hit"), ` ${t("hit")}`);
    key.append(guessed);
    root.append(key, table);
    return () => {
      const shown = stepper.current as number, now = totals(shown);
      [...head.children].forEach((world, i) => world.toggleAttribute("data-now", i === shown - 1));
      rows.forEach(({ name, cells, total }, m) => {
        cells.replaceChildren(...WORLDS.map((world, i) => {
          const cell = element("span", "hits");
          if (i < shown) cell.append(...world.map((label, k) => element("i", label === ANSWERS[name][k] ? "hit" : "")));
          return cell;
        }));
        total.textContent = String(now[m]);
      });
    };
  },
  say({ stepper, t }) {
    const shown = stepper.current as number, values = Object.fromEntries(totals(shown).map((total, m) => [NAMES[m], total]));
    return !shown ? t("start") : t(shown === WORLDS.length ? "end" : "step", { n: shown, ...values });
  },
});
