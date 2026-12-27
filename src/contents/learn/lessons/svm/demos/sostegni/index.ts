// Eight points and their widest street: taking a point away moves it only if the point was on the edge.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { pair } from "@/scripts/learn/kit/plane";
import { type Cases, EIGHT, type Street, widest, widthOf } from "../../samples";
import { createStreet, element, groups, tall } from "../../view";

const NAMES = [..."ABCDEFGH"], REACH = 6;
/** The names of the points taken away, one after the other. */
type State = { out: string };
const known = new Map<string, { cases: Cases; names: string[]; street: Street | null }>();
/** What is left, and its street: none when a group is empty. */
function left(out: string) {
  const key = [...out].sort().join("");
  if (!known.has(key)) {
    const rows = NAMES.map((_, i) => i).filter((i) => !key.includes(NAMES[i])), cases = { x: rows.map((i) => EIGHT.x[i]), y: rows.map((i) => EIGHT.y[i]) };
    known.set(key, { cases, names: rows.map((i) => NAMES[i]), street: new Set(cases.y).size > 1 ? widest(cases) : null });
  }
  return known.get(key)!;
}
const holders = ({ names, street }: ReturnType<typeof left>) => names.filter((_, i) => (street?.push[i] ?? 0) > 1e-6);

export default defineDemo({
  initial: { out: "" } as State,
  text: {
    it: { x: "x₁", y: "x₂", points: "Punti nel piano", say: "Strada larga {width}. La reggono {names}.", none: "Un gruppo è vuoto: senza due gruppi non c’è un confine da cercare.", and: "{list} e {last}" },
    en: { x: "x₁", y: "x₂", points: "Points in the plane", say: "Street {width} wide. It is held up by {names}.", none: "One group is empty: without two groups there is no border to look for.", and: "{list} and {last}" },
  },
  mount(root, context) {
    const { store, t, signal } = context;
    const toggle = (name: string) => {
      const { out } = store.get();
      store.set({ out: out.includes(name) ? out.replace(name, "") : out + name });
    };
    const plane = createStreet(context, {
      reach: REACH, labels: { x: t("x"), y: t("y") }, height: () => tall(context, 250), border: () => left(store.get().out).street,
      paint({ plot }) {
        const now = left(store.get().out), hold = holders(now);
        groups(plot, now.cases, 11);
        now.names.forEach((name, i) => {
          if (hold.includes(name)) plot.highlight(pair(now.cases.x[i]), 10);
          plot.text(name, pair(now.cases.x[i]), { dy: hold.includes(name) ? -17 : -12 });
        });
      },
    });
    const row = element("div", "points");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", t("points"));
    const buttons = NAMES.map((name) => {
      const button = element("button", "", name);
      button.type = "button";
      button.addEventListener("click", () => toggle(name), { signal });
      return button;
    });
    row.append(...buttons);
    root.append(plane.canvas, row);
    return () => {
      const { out } = store.get();
      buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(!out.includes(NAMES[i]))));
      plane.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const now = left(store.get().out), names = holders(now);
    return now.street ? t("say", { width: number(widthOf(now.street), 2), names: t("and", { list: names.slice(0, -1).join(", "), last: names.at(-1)! }) }) : t("none");
  },
  goals: {
    still: ({ out }) => [..."BCDGH"].every((name) => out.includes(name)) && out.length === 5,
  },
});
