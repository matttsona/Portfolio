// Three voters, five questions: the reader decides who is right where, and counts the majority.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { majorityOf, rightsOf, VOTES } from "../../samples";
import { element } from "../../view";

const NAMES = ["A", "B", "C"];
const countOf = (votes: string) => majorityOf(votes).filter(Boolean).length;

export default defineDemo({
  initial: { votes: VOTES },
  text: {
    it: { table: "Chi ha ragione in ogni domanda", question: "Domanda {n}", voter: "Modello {name}", right: "giusta", wrong: "sbagliata", majority: "Voto", total: "Giuste", say: "Giuste su 5: {a} per A, {b} per B, {c} per C. Il voto: {all}. {end}", more: "Meglio di ciascuno.", less: "Peggio di ciascuno.", between: "Non è né meglio né peggio di tutti e tre." },
    en: { table: "Who is right on each question", question: "Question {n}", voter: "Model {name}", right: "right", wrong: "wrong", majority: "Vote", total: "Right", say: "Right out of 5: {a} for A, {b} for B, {c} for C. The vote: {all}. {end}", more: "Better than each of them.", less: "Worse than each of them.", between: "Neither better nor worse than all three." },
  },
  mount(root, { store, t, signal }) {
    const table = element("table", "votes"), head = table.createTHead().insertRow(), body = table.createTBody();
    table.setAttribute("aria-label", t("table"));
    head.append(element("td"), ...Array.from({ length: 5 }, (_, q) => {
      const cell = Object.assign(element("th", "", String(q + 1)), { scope: "col" });
      cell.setAttribute("aria-label", t("question", { n: q + 1 }));
      return cell;
    }), Object.assign(element("th", "", t("total")), { scope: "col" }));
    const voters = [0, 1, 2].map((v) => {
      const row = body.insertRow();
      row.append(Object.assign(element("th", "", NAMES[v]), { scope: "row" }));
      const buttons = Array.from({ length: 5 }, (_, q) => {
        const button = Object.assign(element("button"), { type: "button" }), place = 5 * v + q;
        button.addEventListener("click", () => {
          const { votes } = store.get();
          store.set({ votes: votes.slice(0, place) + (votes[place] === "1" ? "0" : "1") + votes.slice(place + 1) });
        }, { signal });
        row.insertCell().append(button);
        return button;
      });
      return { buttons, total: row.insertCell() };
    });
    const last = table.createTFoot().insertRow();
    last.append(Object.assign(element("th", "", t("majority")), { scope: "row" }));
    const together = Array.from({ length: 5 }, () => last.insertCell()), sum = last.insertCell();
    root.append(table);
    return () => {
      const { votes } = store.get(), rights = rightsOf(votes), majority = majorityOf(votes);
      const write = (el: HTMLElement, right: boolean, name: string) => {
        el.textContent = right ? "✓" : "✗";
        el.toggleAttribute("data-right", right);
        el.setAttribute("aria-label", name);
      };
      voters.forEach(({ buttons, total }, v) => {
        buttons.forEach((button, q) => write(button, votes[5 * v + q] === "1", `${t("voter", { name: NAMES[v] })}, ${t("question", { n: q + 1 }).toLowerCase()}: ${t(votes[5 * v + q] === "1" ? "right" : "wrong")}`));
        total.textContent = String(rights[v]);
      });
      together.forEach((cell, q) => {
        cell.textContent = majority[q] ? "✓" : "✗";
        cell.toggleAttribute("data-right", majority[q]);
      });
      sum.textContent = String(countOf(votes));
    };
  },
  say({ store, t }) {
    const { votes } = store.get(), [a, b, c] = rightsOf(votes), all = countOf(votes);
    return t("say", { a, b, c, all, end: t(all > Math.max(a, b, c) ? "more" : all < Math.min(a, b, c) ? "less" : "between") });
  },
  goals: { worse: ({ votes }) => rightsOf(votes).every((n) => n >= 3) && countOf(votes) < Math.min(...rightsOf(votes)) },
});
