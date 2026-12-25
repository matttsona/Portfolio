// Six laws of growth and one number of data: how long each takes, on a scale where every third is a billion times the
// one before.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { type Law, POWERS, SIZES, SPEEDS } from "../../samples";
import { big, element, timeOf } from "../../view";

const LAWS: [Law, string][] = [["one", "1"], ["log", "log₂ n"], ["n", "n"], ["nlog", "n log₂ n"], ["n2", "n²"], ["2n", "2ⁿ"]];
/** Seconds, as powers of ten: from a billionth of a second to 32 billion years. */
const SCALE = { from: -9, to: 18 };

export default defineDemo({
  initial: { size: SIZES.indexOf(1000), speed: "now" },
  text: {
    it: { size: "Dati (n)", speed: "Computer", now: "Di oggi", fast: "1000 volte più veloce", second: "1 s", life: "32 anni", say: "Con n = {n}: n log₂ n dura {nlog}, n² dura {n2}, 2ⁿ dura {exp}." },
    en: { size: "Items (n)", speed: "Computer", now: "Today’s", fast: "1000 times faster", second: "1 s", life: "32 years", say: "With n = {n}: n log₂ n lasts {nlog}, n² lasts {n2}, 2ⁿ lasts {exp}." },
  },
  mount(root, context) {
    const { store, t, locale } = context;
    const size = createSlider(context, "size", { label: t("size"), min: 0, max: SIZES.length - 1, show: (i) => big(SIZES[i], locale) });
    const speed = createChoice(context, "speed", { label: t("speed"), options: (["now", "fast"] as const).map((value) => ({ value, text: t(value) })) });
    const table = element("div", "laws"), head = element("div"), marks = element("p", "marks");
    marks.append(element("span", "", t("second")), element("span", "", t("life")));
    head.append(marks);
    table.append(head);
    const rows = LAWS.map(([law, name]) => {
      const row = element("div"), bar = element("i"), time = element("b");
      row.append(element("span", "", name), bar, time);
      table.append(row);
      return { law, bar, time };
    });
    root.append(size.element, speed.element, table);
    return () => {
      const now = store.get(), n = SIZES[now.size];
      size.update();
      speed.update();
      for (const { law, bar, time } of rows) {
        const power = POWERS[law](n) - SPEEDS[now.speed as "now"];
        bar.style.setProperty("--value", String(Math.max(0, Math.min(100, (100 * (power - SCALE.from)) / (SCALE.to - SCALE.from)))));
        time.textContent = timeOf(power, locale);
      }
    };
  },
  say({ store, t, locale }) {
    const { size, speed } = store.get(), n = SIZES[size], time = (law: Law) => timeOf(POWERS[law](n) - SPEEDS[speed as "now"], locale);
    return t("say", { n: big(n, locale), nlog: time("nlog"), n2: time("n2"), exp: timeOf(POWERS["2n"](n) - SPEEDS[speed as "now"], locale, true) });
  },
  goals: { wall: ({ size, speed }) => speed === "fast" && SIZES[size] === 70 },
});
