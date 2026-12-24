// A matrix times a vector, one multiplication at a time: every row of the table meets the reader's tastes.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { ROWS, TABLE } from "../../films";
import { multiply, tastes, times } from "../../model";
import { factor, words } from "../../view";

export default defineDemo({
  initial: { tastes },
  text: {
    it: { ...words.it, fright: "paura", films: "film", score: "punti", yours: "i tuoi gusti", say: "{film}: {sum}.", done: "Primo in classifica: {best}." },
    en: { ...words.en, fright: "fright", films: "film", score: "score", yours: "your tastes", say: "{film}: {sum}.", done: "First in the ranking: {best}." },
  },
  steps: {
    *run({ tastes }) {
      for (const scores of multiply(ROWS, tastes)) yield [...scores];
    },
    interval: 900,
  },
  mount(root, { store, stepper, t, number }) {
    const el = (tag: string, text = "") => Object.assign(document.createElement(tag), { textContent: text });
    const table = el("table"), head = document.createElement("thead"), body = document.createElement("tbody");
    table.className = "matrix";
    const heading = (text: string, scope: string) => {
      const cell = el("th", text);
      cell.setAttribute("scope", scope);
      return cell;
    };
    const names = document.createElement("tr"), mine = document.createElement("tr");
    names.append(...[t("films"), t("action"), t("comedy"), t("fright"), t("score")].map((text) => heading(text, "col")));
    const tasteCells = tastes.map(() => el("td"));
    mine.className = "mine";
    mine.append(heading(t("yours"), "row"), ...tasteCells, el("td"));
    head.append(names, mine);
    const rows = TABLE.map(({ id, row }) => {
      const line = document.createElement("tr"), cells = row.map((value) => el("td", number(value))), score = el("td");
      score.className = "score";
      line.append(heading(t(id), "row"), ...cells, score);
      body.append(line);
      return { cells, score };
    });
    table.append(head, body);
    root.append(table);
    return () => {
      const { tastes } = store.get(), scores = stepper.current, row = scores.length - 1, column = stepper.index % tastes.length;
      tasteCells.forEach((cell, i) => {
        cell.textContent = number(tastes[i]);
        cell.classList.toggle("now", i === column);
      });
      rows.forEach(({ cells, score }, j) => {
        cells.forEach((cell, i) => {
          cell.classList.toggle("now", j === row && i === column);
          cell.classList.toggle("used", j < row || (j === row && i < column));
        });
        score.textContent = scores[j] === undefined ? "" : number(scores[j]);
        score.classList.toggle("now", j === row);
      });
    };
  },
  say({ store, stepper, t, number }) {
    const { tastes } = store.get(), scores = stepper.current, row = scores.length - 1, column = stepper.index % tastes.length;
    const terms = ROWS[row].slice(0, column + 1).map((value, i) => `${factor(value, number)} × ${factor(tastes[i], number)}`).join(" + ");
    const said = t("say", { film: t(TABLE[row].id), sum: `${terms} = ${number(scores[row])}` });
    if (!stepper.done) return said;
    const most = Math.max(...scores);
    return `${said} ${t("done", { best: TABLE.filter((_, i) => scores[i] === most).map(({ id }) => t(id)).join(", ") })}`;
  },
  goals: {
    /** Only the fright changed, and the volcano is first by itself. */
    volcano({ tastes: now }) {
      const [volcano, ...others] = times(ROWS, now);
      return now[0] === tastes[0] && now[1] === tastes[1] && volcano > Math.max(...others);
    },
  },
});
