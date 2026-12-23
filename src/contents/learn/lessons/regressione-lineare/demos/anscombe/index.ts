// Four sets of numbers made by F. J. Anscombe in 1973: the same line and the same measures, four different stories.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import file from "../../data/anscombe.json" with { type: "json" };
import { fitted, judge, mean } from "../../model";
import { createTable, daysOf, drawLine, element, isWide, share, words } from "../../view";

const sets = file.sets.map(({ x, y }) => ({ days: daysOf({ x, y }), line: fitted(x, y), mx: mean(x), my: mean(y), rmse: judge(x, y, fitted(x, y)).rmse }));
const X = { min: 2, max: 20, step: 6 }, Y = { min: 2, max: 14, step: 4 };

export default defineDemo({
  initial: {},
  text: {
    it: {
      ...words.it, group: "Gruppo", table: "Le misure dei quattro gruppi", mx: "media x", my: "media y",
      s1: "Gruppo 1. I punti stanno intorno alla retta, un po’ sopra e un po’ sotto: qui la retta è una buona descrizione.",
      s2: "Gruppo 2. Stessi numeri, ma i punti seguono una curva. La retta sbaglia sempre allo stesso modo: sopra ai lati, sotto in mezzo.",
      s3: "Gruppo 3. Dieci punti sono quasi in fila perfetta. Uno solo, lontano, inclina la retta.",
      s4: "Gruppo 4. Dieci punti hanno la stessa x. Senza il punto a destra non ci sarebbe nessuna pendenza da calcolare.",
    },
    en: {
      ...words.en, group: "Set", table: "The measures of the four sets", mx: "mean x", my: "mean y",
      s1: "Set 1. The points lie around the line, some above and some below: here the line is a good description.",
      s2: "Set 2. The same numbers, but the points follow a curve. The line is always wrong in the same way: too high at the sides, too low in the middle.",
      s3: "Set 3. Ten points are almost perfectly in line. A single one, far away, tilts the line.",
      s4: "Set 4. Ten points have the same x. Without the point on the right there would be no slope to work out.",
    },
  },
  steps: { run: () => [0, 1, 2, 3].values(), interval: 3500 },
  mount(root, context) {
    const { stepper, t: text, number } = context;
    const height = () => (isWide() ? 220 : share(context, 110, 0.5, 130, 230));
    const box = element("div", "quartet");
    const plots = sets.map(({ days, line }, i) => {
      const figure = document.createElement("figure"), canvas = element("canvas") as HTMLCanvasElement;
      canvas.setAttribute("aria-hidden", "true");
      figure.append(element("figcaption", "", `${text("group")} ${i + 1}`), canvas);
      box.append(figure);
      return createPlot(canvas, {
        x: X, y: Y, height, padding: { top: 10, right: 6, bottom: 22, left: 24 },
        paint(plot) {
          plot.axes();
          drawLine(plot, line, { x: X, y: Y });
          if (i <= stepper.current) plot.points(days, { size: 7, packed: true, quiet: i !== stepper.current });
        },
      }, context);
    });
    const table = createTable([{ text: text("group") }, { text: text("mx") }, { text: text("my") }, { text: "a" }, { text: "b" }, { text: "RMSE" }], text("table"));
    root.append(box);
    context.more.append(table.element);
    return () => {
      for (const plot of plots) plot.redraw();
      const rows = sets.map(({ mx, my, line, rmse }, i) => [number(i + 1), number(mx), number(my, 1), number(line.a), number(line.b, 1), number(rmse, 1)]);
      table.update(rows, [], stepper.current);
    };
  },
  say: ({ stepper, t: text }) => text((["s1", "s2", "s3", "s4"] as const)[stepper.current]),
});
