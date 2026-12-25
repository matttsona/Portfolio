// The Titanic's passengers: how many a model gets right with one column, for each column, and with all those already written at the
// moment of the answer. A column written later is an answer in disguise.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { COLUMNS, known, PASSENGERS, right } from "../../samples";
import { createDrawing, percent, tall } from "../../view";

const share = (count: number) => percent(count / PASSENGERS);
const alone = COLUMNS.map(({ name }) => share(right([name]))), together = [0, 1, 2].map((moment) => right(known(moment))), always = share(right([]));

export default defineDemo({
  initial: { moment: "0" },
  text: {
    it: {
      moment: "Quando rispondi", m0: "Partenza", m1: "Naufragio", m2: "Dopo", x: "risposte giuste, %", port: "porto", class: "classe", sex: "sesso", boat: "scialuppa", body: "corpo", all: "insieme", always: "sempre «morto»",
      say: "Le colonne già scritte sono {columns}. Insieme danno {right} risposte giuste su {all}: {share}%.",
    },
    en: {
      moment: "When you answer", m0: "Sailing", m1: "Sinking", m2: "After", x: "right answers, %", port: "port", class: "class", sex: "sex", boat: "lifeboat", body: "body", all: "together", always: "always “died”",
      say: "The columns already written are {columns}. Together they give {right} right answers out of {all}: {share}%.",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createDrawing(context, {
      x: { min: 50, max: 100, step: 10, label: t("x") }, y: { min: -0.6, max: COLUMNS.length + 0.6, step: 0 }, padding: { top: 24, right: 16, bottom: 38, left: 78 }, height: () => tall(context, 200, 260, 320),
      paint(plot) {
        const moment = Number(store.get().moment), top = COLUMNS.length;
        plot.axes();
        plot.line([{ x: always, y: -0.6 }, { x: always, y: top + 0.6 }], { dashed: true });
        plot.text(t("always"), { x: always, y: top + 0.6 }, { dy: -8 });
        COLUMNS.forEach(({ name, at }, i) => {
          const y = top - i, there = at <= moment;
          plot.text(`${t(name)} `, { x: 50, y }, { align: "right", dy: 4 });
          if (there) plot.line([{ x: 50, y }, { x: alone[i], y }], { thin: true });
          plot.points([{ x: alone[i], y }], { shape: there ? "disc" : "ring", quiet: !there });
        });
        const y = 0, x = share(together[moment]);
        plot.text(`${t("all")} `, { x: 50, y }, { align: "right", dy: 4 });
        plot.region({ x0: 50, x1: x, y0: y - 0.28, y1: y + 0.28 }, { level: 0.5 });
        plot.line([{ x, y: y - 0.35 }, { x, y: y + 0.35 }]);
      },
    });
    const moment = createChoice(context, "moment", { label: t("moment"), options: [["0", t("m0")], ["1", t("m1")], ["2", t("m2")]].map(([value, text]) => ({ value, text })) });
    root.append(moment.element, canvas);
    return () => {
      moment.update();
      plot.redraw();
    };
  },
  say({ store, t, number, locale }) {
    const moment = Number(store.get().moment), columns = new Intl.ListFormat(locale === "en" ? "en-GB" : locale).format(known(moment).map((name) => t(name)));
    return t("say", { columns, right: together[moment], all: PASSENGERS, share: number(share(together[moment]), 1) });
  },
});
