// "For all" or "there is", with an arrow or with "and": what each of the four formulas asks of every figure.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { FEW, type Joint, judged, type Quantifier } from "../../samples";
import { button, element, figure } from "../../view";

export default defineDemo({
  initial: { quantifier: "all", joint: "if", full: [true, false, false, false] },
  text: {
    it: {
      quantifier: "Quante", joint: "Unione", all: "∀ per ogni", some: "∃ esiste", if: "→ allora", and: "∧ e", figures: "Le figure: toccane una per riempirla o svuotarla",
      circle: "Cerchio(x)", full: "Pieno(x)", formula: "∀x (Cerchio(x) → Pieno(x))", yes: "V", no: "F", table: "La formula, figura per figura",
      all_if: "Ogni cerchio è pieno.", all_and: "Ogni figura è un cerchio, ed è piena.", some_and: "Qualche cerchio è pieno.", some_if: "C’è una figura che, se è un cerchio, è piena.",
      true: "vera", false: "falsa", says: "Dice: «{text}» Qui è {value}",
      all_true: ": tutte le figure danno V.", all_false: ": basta una F, quella di {name}.", some_true: ": basta una V, quella di {name}.", some_false: ": nessuna figura dà V.",
      filled: "piena", hollow: "vuota", shape_circle: "cerchio", shape_square: "quadrato", shape_triangle: "triangolo",
    },
    en: {
      quantifier: "How many", joint: "Joined by", all: "∀ for all", some: "∃ there is", if: "→ then", and: "∧ and", figures: "The figures: touch one to fill or empty it",
      circle: "Circle(x)", full: "Filled(x)", formula: "∀x (Circle(x) → Filled(x))", yes: "T", no: "F", table: "The formula, figure by figure",
      all_if: "Every circle is filled.", all_and: "Every figure is a circle, and is filled.", some_and: "Some circle is filled.", some_if: "There is a figure that, if it is a circle, is filled.",
      true: "true", false: "false", says: "It says: “{text}” Here it is {value}",
      all_true: ": all the figures give T.", all_false: ": one F is enough, that of {name}.", some_true: ": one T is enough, that of {name}.", some_false: ": no figure gives T.",
      filled: "filled", hollow: "empty", shape_circle: "circle", shape_square: "square", shape_triangle: "triangle",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    const quantifier = createChoice(context, "quantifier", { label: t("quantifier"), options: [{ value: "all", text: t("all") }, { value: "some", text: t("some") }] });
    const joint = createChoice(context, "joint", { label: t("joint"), options: [{ value: "if", text: t("if") }, { value: "and", text: t("and") }] });
    const knobs = element("div", "knobs"), formula = element("p", "written"), table = element("table", "truth"), top = element("tr"), body = element("tbody"), head = element("thead");
    knobs.append(quantifier.element, joint.element);
    table.setAttribute("aria-label", t("table"));
    const marks = ["x", t("circle"), t("full"), ""].map((text) => {
      const cell = element("th", "", text);
      cell.scope = "col";
      return cell;
    });
    top.append(...marks);
    head.append(top);
    const rows = FEW.map((one, i) => {
      const row = element("tr"), cells = [0, 1, 2].map(() => element("td")), name = element("td", "who");
      const press = button(context, "fill", () => store.set({ full: store.get().full.map((full, k) => (k === i ? !full : full)) }));
      name.append(press);
      row.append(name, ...cells);
      return { one, row, press, cells };
    });
    body.append(...rows.map(({ row }) => row));
    table.append(head, body);
    root.append(knobs, formula, table);
    return () => {
      const { quantifier: which, joint: how, full } = store.get(), { each } = judged(which as Quantifier, how as Joint, full);
      quantifier.update();
      joint.update();
      const sign = how === "if" ? "→" : "∧";
      formula.textContent = t("formula").replace("∀", which === "all" ? "∀" : "∃").replace("→", sign);
      marks[3].textContent = `${t("circle")} ${sign} ${t("full")}`.replaceAll("(x)", "");
      rows.forEach(({ one, press, cells }, i) => {
        press.replaceChildren(figure(one.shape, one.name, full[i]));
        press.setAttribute("aria-label", `${one.name}, ${t(`shape_${one.shape}`)}: ${t(full[i] ? "filled" : "hollow")}`);
        press.setAttribute("aria-pressed", String(full[i]));
        [one.shape === "circle", full[i], each[i]].forEach((value, k) => {
          cells[k].textContent = t(value ? "yes" : "no");
          cells[k].dataset.value = String(value);
        });
      });
    };
  },
  say({ store, t }) {
    const { quantifier, joint, full } = store.get(), { each, whole } = judged(quantifier as Quantifier, joint as Joint, full), all = quantifier === "all";
    const name = FEW[Math.max(0, each.indexOf(!all))].name;
    return t("says", { text: t(`${quantifier as Quantifier}_${joint as Joint}`), value: t(whole ? "true" : "false") }) + t(`${all ? "all" : "some"}_${whole ? "true" : "false"}`, { name });
  },
  goals: {
    /** "There is", with the arrow: true, and not one circle is filled. */
    trap: ({ quantifier, joint, full }) => quantifier === "some" && joint === "if" && judged("some", "if", full).whole && !judged("some", "and", full).whole,
  },
});
