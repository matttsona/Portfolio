// The same forty points twice: with their two measures, and with the two squares. A point moved down here moves up there.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { pair } from "@/scripts/learn/kit/plane";
import { createPlot } from "@/scripts/learn/kit/plot";
import { LIMIT, RING } from "../../samples";
import { drawing, element, groups, tall } from "../../view";

const REACH = 2.8, UP = 7.2, PAD = { top: 22, right: 8, bottom: 36, left: 22 };
const circle = Array.from({ length: 73 }, (_, i) => ({ x: Math.sqrt(LIMIT) * Math.cos((i * Math.PI) / 36), y: Math.sqrt(LIMIT) * Math.sin((i * Math.PI) / 36) }));
const held = (value: number) => Math.max(-2.6, Math.min(2.6, Math.round(value * 10) / 10));

export default defineDemo({
  initial: { a: 1.5, b: -1.8 },
  text: {
    it: { a: "x₁", b: "x₂", down: "Quaggiù", up: "Lassù", upA: "x₁²", upB: "x₂²", say: "Quaggiù ({a}; {b}), lassù ({upA}; {upB}). I due quadrati insieme fanno {sum}: {side}.", inside: "sotto 2,25, dentro", outside: "sopra 2,25, fuori" },
    en: { a: "x₁", b: "x₂", down: "Down here", up: "Up there", upA: "x₁²", upB: "x₂²", say: "Down here ({a}, {b}), up there ({upA}, {upB}). The two squares together make {sum}: {side}.", inside: "below 2.25, inside", outside: "above 2.25, outside" },
  },
  mount(root, context) {
    const { store, t, number, signal } = context, pairOf = element("div", "pair"), height = (width: number) => Math.min(innerWidth < 360 ? 1.6 * width : innerWidth < 768 ? 1.3 * width : width, tall(context, 260, 120, 320));
    const [down, up] = (["down", "up"] as const).map((name) => {
      const figure = element("div"), canvas = drawing();
      figure.append(element("p", "", t(name)), canvas);
      pairOf.append(figure);
      return canvas;
    });
    // (The circle stays a circle: the same scale both ways.)
    const reach = () => {
      const across = down.clientWidth - PAD.left - PAD.right, high = Math.max(1, down.clientHeight - PAD.top - PAD.bottom), least = Math.min(across, high);
      return { x: (REACH * across) / least, y: (REACH * high) / least };
    };
    const plots = [
      createPlot(down, {
        x: () => ({ min: -reach().x, max: reach().x, step: 2, label: t("a") }), y: () => ({ min: -reach().y, max: reach().y, step: 2, label: t("b") }), padding: PAD, height,
        paint(plot) {
          const { a, b } = store.get();
          plot.axes();
          plot.line(circle);
          groups(plot, RING.x.map(pair), RING.y, 8);
          plot.points([{ x: a, y: b }], { shape: "square", size: 11 });
        },
      }, context),
      createPlot(up, {
        x: { min: 0, max: UP, step: 2, label: t("upA") }, y: { min: 0, max: UP, step: 2, label: t("upB") }, padding: PAD, height,
        paint(plot) {
          const { a, b } = store.get();
          plot.axes();
          plot.line([{ x: 0, y: LIMIT }, { x: LIMIT, y: 0 }]);
          groups(plot, RING.x.map(([a, b]) => ({ x: a ** 2, y: b ** 2 })), RING.y, 8);
          plot.points([{ x: a ** 2, y: b ** 2 }], { shape: "square", size: 11 });
        },
      }, context),
    ];
    const probe = { probe: true };
    dragPoint(down, plots[0], {
      grab: (at, touch) => (Math.hypot(at.x - store.get().a, at.y - store.get().b) < (touch ? 0.7 : 0.4) ? probe : null),
      from: () => ({ x: store.get().a, y: store.get().b }),
      move: (_, to) => store.set({ a: held(to.x), b: held(to.y) }),
      place: (at) => store.set({ a: held(at.x), b: held(at.y) }),
    }, signal);
    const sliders = (["a", "b"] as const).map((key) => createSlider(context, key, { label: t(key), min: -2.6, max: 2.6, step: 0.1, show: (value) => number(value, 1) }));
    root.append(pairOf, ...sliders.map(({ element }) => element));
    return () => {
      sliders.forEach(({ update }) => update());
      plots.forEach((plot) => plot.redraw());
    };
  },
  say({ store, t, number }) {
    const { a, b } = store.get(), sum = a ** 2 + b ** 2;
    return t("say", { a: number(a, 1), b: number(b, 1), upA: number(a ** 2, 2), upB: number(b ** 2, 2), sum: number(sum, 2), side: t(sum < LIMIT ? "inside" : "outside") });
  },
  goals: { land: ({ a, b }) => Math.abs(a ** 2 - 4) < 0.05 && Math.abs(b ** 2 - 1) < 0.05 },
});
