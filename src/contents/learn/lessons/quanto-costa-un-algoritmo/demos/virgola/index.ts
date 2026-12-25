// Two tenths added as a computer does it: the numbers it has are the ticks of a ruler, enlarged around the right result.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { addTenths, type Format, type Kept, plain } from "../../samples";
import { decimals, element, tall } from "../../view";

const SIDE = 2.6;
/** What a program would print: as many digits as it takes to tell the number from its neighbours. */
const PRINTED: Record<Format, (value: number) => number> = { "16": (value) => Number(value.toPrecision(5)), "32": (value) => Number(value.toPrecision(9)), "64": (value) => value };

export default defineDemo({
  initial: { a: 1, b: 2, format: "64" },
  text: {
    it: {
      a: "Primo numero", b: "Secondo numero", format: "Bit per numero", exact: "{c} esatto", tick: "Fra due tacche",
      after: "{a} + {b} cade una tacca dopo {c}: il computer risponde {sum}.", before: "{a} + {b} cade una tacca prima di {c}: il computer risponde {sum}.", same: "{a} + {b} cade proprio sulla tacca di {c}: qui il conto torna.",
    },
    en: {
      a: "First number", b: "Second number", format: "Bits per number", exact: "exactly {c}", tick: "Between two ticks",
      after: "{a} + {b} falls one tick after {c}: the computer answers {sum}.", before: "{a} + {b} falls one tick before {c}: the computer answers {sum}.", same: "{a} + {b} falls right on the tick of {c}: here the sum comes out right.",
    },
  },
  mount(root, context) {
    const { store, t, number, locale, more } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: -SIDE, max: SIDE, step: 0 }, y: { min: 0, max: 1, step: 0 }, padding: { top: 22, right: 4, bottom: 40, left: 4 }, height: () => tall(context, 400, 120, 160),
      paint(plot) {
        const { a, b, format } = store.get(), { exact, off } = addTenths(a, b, format as Format), right = number((a + b) / 10);
        plot.line([{ x: -SIDE, y: 0 }, { x: SIDE, y: 0 }], { thin: true });
        for (let tick = -Math.floor(SIDE); tick <= SIDE; tick++) plot.line([{ x: tick, y: 0 }, { x: tick, y: 0.8 }]);
        plot.line([{ x: exact, y: 0 }, { x: exact, y: 1 }], { dashed: true });
        plot.text(t("exact", { c: right }), { x: exact, y: 1 }, { dy: -7 });
        plot.points([{ x: 0, y: 0.4 }], { size: 11 });
        plot.points([{ x: off, y: 0.4 }], { size: 21, shape: "ring" });
        plot.text(`${number(a / 10)} + ${number(b / 10)}`, { x: off, y: 0 }, { dy: 16 });
        plot.text(right, { x: 0, y: 0 }, { dy: 32 });
      },
    }, context);
    const sliders = (["a", "b"] as const).map((key) => createSlider(context, key, { label: t(key), min: 1, max: 9, show: (tenths) => number(tenths / 10) }));
    const format = createChoice(context, "format", { label: t("format"), options: ["16", "32", "64"].map((value) => ({ value, text: value })) });
    root.append(format.element, ...sliders.map(({ element }) => element), canvas);
    const table = element("dl", "digits");
    more.append(table);
    return () => {
      for (const control of [format, ...sliders]) control.update();
      plot.redraw();
      const { a, b, format: kind } = store.get(), { parts, sum, right } = addTenths(a, b, kind as Format), one = number(a / 10), two = number(b / 10);
      const rows: [string, Kept][] = [[one, parts[0]], [two, parts[1]], [`${one} + ${two}`, sum], [number((a + b) / 10), right], [t("tick"), { whole: 1n, scale: right.scale }]];
      table.replaceChildren(...rows.flatMap(([name, kept]) => [element("dt", "", name), element("dd", "", decimals(kept, locale))]));
    };
  },
  say({ store, t, number, locale }) {
    const { a, b, format } = store.get(), { sum, off } = addTenths(a, b, format as Format);
    const printed = String(PRINTED[format as Format](plain(sum)));
    return t(off > 0 ? "after" : off < 0 ? "before" : "same", { a: number(a / 10), b: number(b / 10), c: number((a + b) / 10), sum: locale === "it" ? printed.replace(".", ",") : printed });
  },
  goals: { other: ({ a, b, format }) => format === "64" && a + b !== 3 && addTenths(a, b, "64").off !== 0 },
});
