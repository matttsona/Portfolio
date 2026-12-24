// Two methods at a time: how many more errors one makes than the other, on the same messages, draw by draw.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { differences, mean, spread } from "../../model";
import { errorsOf, METHODS } from "../../results";
import { piled, share, words } from "../../view";

const between = (a: string, b: string) => {
  const all = differences(errorsOf(a), errorsOf(b));
  return { all, middle: mean(all), wide: spread(all), a: all.filter((d) => d > 0).length, b: all.filter((d) => d < 0).length, even: all.filter((d) => d === 0).length };
};

export default defineDemo({
  initial: { a: "nb", b: "lr" },
  text: {
    it: { ...words.it, first: "Il primo", second: "Il secondo", x: "errori in più del secondo", same: "È lo stesso metodo: nessuna differenza.", say: "{more} fa in media {middle} errori in più di {less}. Da un sorteggio all’altro la differenza varia di {wide}. Fa meglio {a} in {na} sorteggi, {b} in {nb}, pari in {even}." },
    en: { ...words.en, first: "The first", second: "The second", x: "extra errors of the second", same: "It is the same method: no difference.", say: "{more} makes {middle} more errors than {less} on average. From one draw to the next the difference varies by {wide}. {a} does better in {na} draws, {b} in {nb}, even in {even}." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: -12, max: 12, step: 4, label: t("x") }, y: { min: -0.6, max: 7, step: 0 }, padding: { top: 10, left: 8, right: 14 }, height: () => share(context, innerWidth < 768 ? 440 : 330, 170, 260),
      paint(plot) {
        const { a, b } = store.get(), { all, middle } = between(a, b);
        plot.axes();
        plot.line([{ x: 0, y: -0.6 }, { x: 0, y: 7 }], { thin: true });
        plot.line([{ x: middle, y: -0.6 }, { x: middle, y: 7 }], { dashed: true });
        plot.points(piled(all, 0, 0.95), { shape: "disc", size: 9 });
      },
    }, context);
    const options = METHODS.map((value) => ({ value, text: t(value) }));
    const first = createChoice(context, "a", { label: t("first"), options }), second = createChoice(context, "b", { label: t("second"), options });
    root.append(canvas, first.element, second.element);
    return () => {
      first.update();
      second.update();
      plot.redraw();
    };
  },
  say({ store, t, number, locale }) {
    const { a, b } = store.get(), now = between(a, b), name = (method: string) => words[locale][method as "nb"];
    if (a === b) return t("same");
    const [more, less] = now.middle >= 0 ? [b, a] : [a, b];
    return t("say", { more: name(more), less: name(less), middle: number(Math.abs(now.middle)), wide: number(now.wide), a: name(a), b: name(b), na: now.a, nb: now.b, even: now.even });
  },
  goals: { always: ({ a, b }) => a !== b && Math.max(between(a, b).a, between(a, b).b) === 20 },
});
