// The forty messages of the first draw that at least one method got wrong: a column each, a square for each mistake.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { METHODS, MISSED } from "../../results";
import { createRows, element, names, words } from "../../view";

export default defineDemo({
  initial: { message: 1 },
  text: {
    it: { ...words.it, slider: "Messaggio, da 1 a 40", x: "i 40 messaggi difficili", spam: "Spam", good: "Buono", words: "Parole nel vocabolario, {known} su {all}: ", answer: "{p}%", wrong: "sbaglia", right: "giusto", say: "Messaggio {message}: {kind}. Metodi che sbagliano: {n} su 4 ({who})." },
    en: { ...words.en, slider: "Message, 1 to 40", x: "the 40 hard messages", spam: "Spam", good: "Good", words: "Words in the vocabulary, {known} of {all}: ", answer: "{p}%", wrong: "wrong", right: "right", say: "Message {message}: {kind}. Methods that get it wrong: {n} of 4 ({who})." },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const { canvas, plot } = createRows(context, {
      axis: { min: 0, max: MISSED.length + 1, step: 10, label: t("x") }, height: () => 210,
      paint(plot, rowOf) {
        const at = store.get().message;
        // (Short, so as not to cross the names.)
        METHODS.forEach((_, m) => plot.line([{ x: at, y: rowOf(m) - 0.27 }, { x: at, y: rowOf(m) + 0.27 }]));
        METHODS.forEach((_, m) => plot.points(MISSED.flatMap(({ wrong }, i) => (wrong[m] ? [{ x: i + 1, y: rowOf(m) }] : [])), { shape: "square", size: canvas.clientWidth < 420 ? 5 : 8, packed: true }));
      },
    });
    const slider = createSlider(context, "message", { label: t("slider"), min: 1, max: MISSED.length });
    const message = element("p", "message"), answers = element("ul", "answers");
    root.append(canvas, slider.element, message, answers);
    return () => {
      const now = MISSED[store.get().message - 1], list = element("span", "", now.words);
      list.lang = "en";
      message.replaceChildren(element("b", "", t(now.spam ? "spam" : "good")), t("words", { known: now.known, all: now.all }), list);
      answers.replaceChildren(...METHODS.map((method, m) => {
        const row = element("li");
        row.append(element("span", "", t(method)), element("span", "", t("answer", { p: number(100 * now.p[m], 0) })), element("span", now.wrong[m] ? "wrong" : "", t(now.wrong[m] ? "wrong" : "right")));
        return row;
      }));
      slider.update();
      plot.redraw();
    };
  },
  say(context) {
    const { store, t } = context, { message } = store.get(), { spam, wrong } = MISSED[message - 1];
    return t("say", { message, kind: t(spam ? "spam" : "good").toLowerCase(), n: wrong.filter(Boolean).length, who: names(context, METHODS.filter((_, m) => wrong[m])) });
  },
  goals: { all: ({ message }) => MISSED[message - 1].wrong.every(Boolean) },
});
