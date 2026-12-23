// What an answer costs, by how sure it was and by what the message really is.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { cost } from "../../model";

export default defineDemo({
  initial: { truth: "spam", says: 90 },
  text: {
    it: { x: "probabilità di spam detta dal modello, %", y: "costo", truth: "Il messaggio è davvero", spam: "spam", good: "buono", says: "Il modello dice spam al", say: "Ha dato {right}% alla risposta vera. Costo: −ln({share}) {=cost}." },
    en: { x: "probability of spam given by the model, %", y: "cost", truth: "The message really is", spam: "spam", good: "good", says: "The model says spam at", say: "It gave {right}% to the true answer. Cost: −ln({share}) {=cost}." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const y = () => (store.get().truth === "spam" ? 1 : 0);
    const plot = createPlot(canvas, {
      x: { min: 0, max: 100, label: t("x") }, y: { min: 0, max: 5, label: t("y") },
      height: () => Math.max(180, Math.min(300, context.room() - 290)),
      paint(plot) {
        plot.axes();
        plot.line(Array.from({ length: 197 }, (_, i) => 1 + i / 2).filter((says) => cost(says / 100, y()) <= 5).map((says) => ({ x: says, y: cost(says / 100, y()) })));
        const { says } = store.get();
        plot.points([{ x: says, y: cost(says / 100, y()) }], { shape: "square", size: 11 });
      },
    }, context);
    const says = createSlider(context, "says", { label: t("says"), min: 1, max: 99 }), truth = createChoice(context, "truth", { label: t("truth"), options: (["spam", "good"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(canvas, says.element, truth.element);
    return () => {
      plot.redraw();
      says.update();
      truth.update();
    };
  },
  say({ store, t }) {
    const { truth, says } = store.get(), right = truth === "spam" ? says : 100 - says;
    return t("say", { right, share: right / 100, cost: cost(right / 100, 1) });
  },
  goals: { dear: ({ truth, says }) => truth === "good" && cost(says / 100, 0) >= 3 },
});
