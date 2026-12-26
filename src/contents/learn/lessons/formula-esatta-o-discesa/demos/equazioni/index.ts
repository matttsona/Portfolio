// The formula at work on the days of Seoul: the sums fill, the unknowns go one at a time, the weights come back.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { formatNumber } from "@/scripts/learn/kit/format";
import { atWork, DAYS } from "../../samples";
import { big, box, element } from "../../view";

const NAMES = ["fixed", "warmth", "sun"] as const;

export default defineDemo({
  initial: {},
  text: {
    it: {
      title: "Le tre equazioni", fixed: "fisso", warmth: "temp.", sun: "sole", bikes: "bici", line: "Riga {n}",
      weights: "bici = {fixed} + {warmth} × temperatura + {sunny} × sole",
      day: "Giorno {day}: temperatura {warmth}, sole {sun}, bici {bikes} mila. Ogni casella cresce di un prodotto. Riga 2, colonna sole: + ({warmth}) × {sun} = {product}.",
      days: "Dopo {days} giorni. I numeri sono cresciuti, le caselle no.",
      all: "Dopo {days} giorni, tutti. Da qui in poi i giorni non servono più: bastano queste caselle.",
      first: "Dalla riga 2 tolgo la riga 1 moltiplicata per {second}, dalla riga 3 la riga 1 moltiplicata per {third}. Il peso fisso sparisce da tutte e due.",
      second: "Dalla riga 3 tolgo la riga 2 moltiplicata per {third}. Nella riga 3 resta un solo peso: quello del sole.",
      last: "Riga 3: il peso del sole è {right} / {own} = {weight}.",
      middle: "Riga 2, con il sole già noto: ({right} − {next} × {sun}) / {own} = {weight}. È il peso della temperatura.",
      end: "Riga 1, con gli altri due già noti: il peso fisso è {weight}. Fine: nessun altro passo può migliorare questi tre numeri.",
    },
    en: {
      title: "The three equations", fixed: "fixed", warmth: "temp.", sun: "sun", bikes: "bikes", line: "Row {n}",
      weights: "bikes = {fixed} + {warmth} × temperature + {sunny} × sun",
      day: "Day {day}: temperature {warmth}, sun {sun}, bikes {bikes} thousand. Every cell grows by one product. Row 2, sun column: + ({warmth}) × {sun} = {product}.",
      days: "After {days} days. The numbers have grown, the cells have not.",
      all: "After {days} days, all of them. From here on the days are no longer needed: these cells are enough.",
      first: "From row 2 I take away row 1 multiplied by {second}, from row 3 row 1 multiplied by {third}. The fixed weight disappears from both.",
      second: "From row 3 I take away row 2 multiplied by {third}. Row 3 is left with one weight only: that of the sun.",
      last: "Row 3: the weight of the sun is {right} / {own} = {weight}.",
      middle: "Row 2, with the sun already known: ({right} − {next} × {sun}) / {own} = {weight}. It is the weight of the temperature.",
      end: "Row 1, with the other two already known: the fixed weight is {weight}. Done: no further step can improve these three numbers.",
    },
  },
  steps: { run: () => atWork(), interval: 3200 },
  mount(root, { stepper, t, locale }) {
    const table = element("table", "equations"), head = table.createTHead().insertRow(), body = table.createTBody();
    table.setAttribute("aria-label", t("title"));
    head.append(element("td"), ...[...NAMES, "bikes" as const].map((name) => Object.assign(element("th", "", t(name)), { scope: "col" })));
    const lines = NAMES.map((_, i) => {
      const line = body.insertRow();
      line.append(Object.assign(element("th", "", String(i + 1)), { scope: "row", ariaLabel: t("line", { n: i + 1 }) }));
      return Array.from({ length: 4 }, () => line.insertCell());
    });
    const weights = element("p", "found");
    root.append(box("equations-box", table), weights);
    return () => {
      const { kind, at, pairs, answers, weights: found } = stepper.current, gone = kind === "eliminate" ? at + 1 : kind === "back" ? 2 : 0;
      lines.forEach((cells, i) => cells.forEach((cell, k) => {
        const isGone = k < i && k < gone, value = k === 3 ? answers[i] : pairs[Math.min(i, k)][Math.max(i, k)];
        cell.textContent = isGone ? "0" : big(value, locale, 1);
        cell.toggleAttribute("data-gone", isGone);
        cell.toggleAttribute("data-now", kind === "back" ? i === at && k >= i : kind === "eliminate" ? k === at && i > at : kind === "day" && i === 1 && k === 2);
        // (Below the staircase each cell is the same as its mirror: added up once.)
        cell.toggleAttribute("data-same", !isGone && k < i);
      }));
      const [fixed, warmth, sunny] = found.map((weight) => (weight === null ? "?" : formatNumber(weight, locale, 2)));
      weights.textContent = t("weights", { fixed, warmth, sunny });
    };
  },
  say({ stepper, t, locale }) {
    const { kind, at, pairs, answers, weights } = stepper.current, one = (value: number) => big(value, locale, 1), three = (value: number) => formatNumber(value, locale, 3);
    if (kind === "day") {
      const [, warmth, sun] = DAYS.rows[at - 1];
      return t("day", { day: at, warmth, sun, bikes: DAYS.y[at - 1], product: warmth * sun });
    }
    if (kind === "days") return t(at === DAYS.rows.length ? "all" : "days", { days: at });
    // (Row `at` has not changed since: the shares are still there to be read.)
    if (kind === "eliminate") return t(at ? "second" : "first", { second: three(pairs[0][1] / pairs[0][0]), third: three(pairs[at][2] / pairs[at][at]) });
    const said = { own: one(pairs[at][at]), right: one(answers[at]), weight: three(weights[at]!) };
    if (at === 2) return t("last", said);
    return at ? t("middle", { ...said, next: one(pairs[1][2]), sun: three(weights[2]!) }) : t("end", said);
  },
});
