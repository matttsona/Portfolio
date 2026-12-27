// The price on the answers: a leaf with two flats is held back much more than one with ten.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { answerOf, score } from "../../model";
import { LEAVES } from "../../samples";
import { createCanvas, tall } from "../../view";

const MOST = 20, prices = Array.from({ length: MOST * 4 + 1 }, (_, i) => i / 4), [many, few] = LEAVES;
const at = (leaf: (typeof LEAVES)[number], price: number) => answerOf(leaf.sum, leaf.count, price);

export default defineDemo({
  initial: { price: 0 },
  text: {
    it: {
      price: "Prezzo", x: "prezzo", y: "risposta (centinaia di $)", few: "2 case", many: "10 case",
      say: "Prezzo {price}. Foglia da 2 case: 16 / (2 + {price}) {=few}. Foglia da 10 case: −16 / (10 + {price}) {=many}. Il taglio guadagna {gain}.",
    },
    en: {
      price: "Price", x: "price", y: "answer (hundreds of $)", few: "2 flats", many: "10 flats",
      say: "Price {price}. Leaf of 2 flats: 16 / (2 + {price}) {=few}. Leaf of 10 flats: −16 / (10 + {price}) {=many}. The cut gains {gain}.",
    },
  },
  mount(root, context) {
    const { store, t } = context, canvas = createCanvas();
    const plot = createPlot(canvas, {
      x: { min: 0, max: MOST, step: 5, label: t("x") }, y: { min: -2, max: 8, step: 2, label: t("y") }, height: () => tall(context, 280, 200, 300),
      paint(plot) {
        const { price } = store.get();
        plot.axes();
        plot.line([{ x: 0, y: 0 }, { x: MOST, y: 0 }], { thin: true });
        plot.line([{ x: price, y: -2 }, { x: price, y: 8 }], { thin: true, dashed: true });
        for (const [leaf, name, side] of [[few, "few", -12], [many, "many", 18]] as const) {
          plot.line(prices.map((x) => ({ x, y: at(leaf, x) })), { symbol: "answer" });
          plot.points([{ x: price, y: at(leaf, price) }], { size: 11 });
          plot.text(t(name), { x: 17, y: at(leaf, 17) }, { dy: side });
        }
      },
    }, context);
    const slider = createSlider(context, "price", { label: t("price"), min: 0, max: MOST, symbol: "lambda" });
    root.append(slider.element, canvas);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { price } = store.get();
    return t("say", { price, few: at(few, price), many: at(many, price), gain: number(score(few.sum, few.count, price) + score(many.sum, many.count, price), 1) });
  },
  goals: { half: ({ price }) => Math.abs(at(many, price) - at(many, 0) / 2) < 1e-9 },
});
