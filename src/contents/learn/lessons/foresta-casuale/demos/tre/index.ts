// Three voters, right as often as the reader wants: the eight things that can happen, and in how many the majority is right.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { CASES, chanceOf, majorityRight, most } from "../../crowd";
import { element, keyOf, mark } from "../../view";

export default defineDemo({
  initial: { tenths: 7 },
  text: {
    it: {
      right: "ha ragione", wrong: "sbaglia", inBold: "in grassetto", bold: "la maggioranza ha ragione", slider: "Ognuno ha ragione, volte su 10", sum: "Somma, in grassetto",
      say: "Da solo, ognuno ha ragione {p} volte su 10. La maggioranza ha ragione {m} volte su 1000: {verdict}",
      better: "più di uno solo.", worse: "meno di uno solo.", same: "come uno solo.",
    },
    en: {
      right: "right", wrong: "wrong", inBold: "in bold", bold: "the majority is right", slider: "Each one is right, times out of 10", sum: "Sum, in bold",
      say: "Alone, each one is right {p} times out of 10. The majority is right {m} times out of 1000: {verdict}",
      better: "more than one alone.", worse: "less than one alone.", same: "the same as one alone.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, table = element("div", "cases");
    table.setAttribute("aria-hidden", "true");
    const slider = createSlider(context, "tenths", { label: t("slider"), min: 1, max: 9 });
    root.append(keyOf([mark(1), t("right")], [mark(0), t("wrong")], [element("b", "", t("inBold")), t("bold")]), table, slider.element);
    return () => {
      const p = store.get().tenths / 10;
      const row = (right: boolean, first: Node | string, how: string, value: number, extra = "") => {
        const el = element("div", `case ${extra}`, element("span", "three", first), element("span", "", how), element("span", "", number(value, 3)));
        el.toggleAttribute("data-right", right);
        return el;
      };
      const rows = CASES.map((rights) => {
        const el = row(most(rights), "", rights.map((right) => number(right ? p : 1 - p, 1)).join(" × "), chanceOf(rights, p));
        el.firstElementChild!.append(...rights.map((right) => mark(right ? 1 : 0)));
        return el;
      });
      const sum = element("div", "case sum", element("span", "", ""), element("span", "", t("sum")), element("span", "", number(majorityRight(3, p), 3)));
      sum.dataset.right = "";
      table.replaceChildren(...rows, sum);
      slider.update();
    };
  },
  say({ store, t }) {
    const { tenths } = store.get(), m = Math.round(1000 * majorityRight(3, tenths / 10));
    return t("say", { p: tenths, m, verdict: t(m > 100 * tenths ? "better" : m < 100 * tenths ? "worse" : "same") });
  },
  goals: { worse: ({ tenths }) => majorityRight(3, tenths / 10) < tenths / 10 - 1e-9 },
});
