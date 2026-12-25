// A shop's delivery charges, a rule more at each step: every parcel there can be is a square, and the ones whose price has
// changed are inked.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { CHARGES, grow, PARCELS, type Parcel } from "../../samples";
import { element } from "../../view";

type Charge = "any" | "heavy" | "islands" | "abroad" | "large" | "urgent" | "member" | "fragile";

export default defineDemo({
  initial: {},
  text: {
    it: {
      any: "ogni pacco", heavy: "pacco pesante", islands: "per le isole", abroad: "per l’estero", large: "ordine oltre 50 €", urgent: "consegna urgente", member: "cliente con la tessera", fragile: "pacco fragile", price: "{n} €", free: "gratis",
      light: "leggero", weighty: "pesante", mainland: "per l’Italia", withLarge: "ordine oltre 50 €", withUrgent: "urgente", withMember: "con la tessera", withFragile: "fragile",
      grid: "I 96 pacchi possibili", pairs: "Coppie di regole: {n}", clashes: "coppie che danno due prezzi a uno stesso pacco: {n}",
      start: "Una regola sola: 5 € per ogni pacco. I pacchi possibili sono {all}, e hanno tutti una risposta.",
      say: "La regola {n} cambia il prezzo di {changed} pacchi su {all}. Per esempio questo: {parcel}. Prima {from}, ora {to}.",
    },
    en: {
      any: "any parcel", heavy: "heavy parcel", islands: "to the islands", abroad: "going abroad", large: "order over €50", urgent: "urgent delivery", member: "customer with a card", fragile: "fragile parcel", price: "€{n}", free: "free",
      light: "light", weighty: "heavy", mainland: "to the mainland", withLarge: "order over €50", withUrgent: "urgent", withMember: "with a card", withFragile: "fragile",
      grid: "The 96 possible parcels", pairs: "Pairs of rules: {n}", clashes: "pairs that give one parcel two prices: {n}",
      start: "One rule only: €5 for any parcel. There are {all} possible parcels, and all of them have an answer.",
      say: "Rule {n} changes the price of {changed} parcels out of {all}. This one, for example: {parcel}. Before {from}, now {to}.",
    },
  },
  steps: { run: grow, interval: 3200 },
  mount(root, { stepper, t }) {
    const desk = element("div", "desk charges"), left = element("div"), right = element("div"), rules = element("ol", "rules"), grid = element("div", "parcels"), figures = element("p", "figures"), parts = [element("b"), element("span")];
    grid.setAttribute("role", "img");
    grid.append(...PARCELS.map(() => element("i")));
    rules.append(...CHARGES.map(({ id, price }) => {
      const item = element("li");
      item.append(element("span", "", `${t(id as Charge)} → ${price ? t("price", { n: price }) : t("free")}`));
      return item;
    }));
    figures.append(...parts);
    left.append(rules);
    right.append(element("p", "over", t("grid")), grid);
    desk.append(left, right);
    root.append(desk, figures);
    return () => {
      const { rules: count, changed, pairs, clashes } = stepper.current;
      [...rules.children].forEach((line, i) => {
        line.toggleAttribute("data-later", i >= count);
        line.toggleAttribute("data-now", i === count - 1);
      });
      [...grid.children].forEach((cell, i) => cell.toggleAttribute("data-on", changed.includes(i)));
      grid.setAttribute("aria-label", `${t("grid")}: ${changed.length}`);
      parts[0].textContent = t("pairs", { n: pairs });
      parts[1].textContent = t("clashes", { n: clashes });
    };
  },
  say({ stepper, t }) {
    const { rules, changed, worst } = stepper.current, cost = (price: number) => (price ? t("price", { n: price }) : t("free"));
    if (!worst) return t("start", { all: PARCELS.length });
    const { parcel, from, to } = worst;
    return t("say", { n: rules, changed: changed.length, all: PARCELS.length, parcel: describe(parcel), from: cost(from), to: cost(to) });

    function describe({ heavy, zone, large, urgent, member, fragile }: Parcel): string {
      const parts = [t(heavy ? "weighty" : "light"), t(zone)];
      if (large) parts.push(t("withLarge"));
      if (urgent) parts.push(t("withUrgent"));
      if (member) parts.push(t("withMember"));
      if (fragile) parts.push(t("withFragile"));
      return parts.join(", ");
    }
  },
});
