// A 3x3 kernel over 64x64 cells: a step holds the cell it wrote, the drawing reads the earlier ones back.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";

const SIDE = 64;
const picture = Array.from({ length: SIDE * SIDE }, (_, i) => ((i % SIDE) * Math.floor(i / SIDE)) % 97);

export default defineDemo({
  initial: { centre: 1 },
  text: { it: { centre: "Centro", say: "Cella {at}: {value}" }, en: { centre: "Centre", say: "Cell {at}: {value}" } },
  steps: {
    *run({ centre }) {
      for (let at = 0; at < picture.length; at++) {
        let value = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const x = (at % SIDE) + dx, y = Math.floor(at / SIDE) + dy;
            if (x >= 0 && y >= 0 && x < SIDE && y < SIDE) value += picture[y * SIDE + x] * (dx || dy ? 1 : centre);
          }
        }
        yield { at, value };
      }
    },
  },
  mount(root, context) {
    const { stepper, t } = context;
    const canvas = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE });
    canvas.setAttribute("aria-hidden", "true");
    const pen = canvas.getContext("2d")!;
    const slider = createSlider(context, "centre", { label: t("centre"), min: 1, max: 60 });
    root.append(canvas, slider.element);
    return () => {
      slider.update();
      const image = pen.createImageData(SIDE, SIDE);
      for (let i = 0; i <= stepper.index; i++) image.data[i * 4 + 3] = stepper.at(i)!.value / 8;
      pen.putImageData(image, 0, 0);
    };
  },
  say: ({ stepper, t }) => t("say", stepper.current),
});
