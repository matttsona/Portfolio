// 200 invented planes seen from above, with the holes of those that came back. Where would you put the armour? The holes of
// the others can be asked for, and only here: in a war nobody has them.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { AREA, fly, holes, home, type Part, PART_NAMES, PARTS, PLANES } from "../../samples";
import { createDrawing, createTable, percent, tall } from "../../view";

type Armour = Part | "none";
const ARMOURS: Armour[] = ["none", ...PART_NAMES], REACH = 7.4, PAD = { top: 4, right: 4, bottom: 4, left: 4 };
const flights = Object.fromEntries(ARMOURS.map((armour) => [armour, fly(armour)])) as Record<Armour, ReturnType<typeof fly>>;
const best = Math.max(...ARMOURS.map((armour) => home(flights[armour])));

export default defineDemo({
  initial: { armour: "none", show: "back" },
  text: {
    it: {
      armour: "Corazza", none: "Nessuna", engines: "Motori", cockpit: "Cabina", body: "Fusoliera", wings: "Ali", tail: "Coda", show: "Fori", back: "Di chi torna", all: "Di tutti",
      part: "Parte", area: "Superficie", seen: "Fori di chi torna", every: "Fori di tutti",
      say: "Tornano {home} aerei su {planes}.", more: "La corazza ne salva {more}.",
    },
    en: {
      armour: "Armour", none: "None", engines: "Engines", cockpit: "Cockpit", body: "Body", wings: "Wings", tail: "Tail", show: "Holes", back: "Those back", all: "All planes",
      part: "Part", area: "Surface", seen: "Holes, planes back", every: "Holes, all planes",
      say: "{home} planes out of {planes} come back.", more: "The armour saves {more}.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context;
    let half = 10.5;
    const { canvas, plot } = createDrawing(context, {
      x: () => ({ min: -half, max: half, step: 0 }), y: { min: -REACH, max: REACH, step: 0 }, padding: PAD,
      // (The same unit on both sides: as wide as it is, no less than the wings.)
      height(width) {
        const height = Math.min(tall(context, 230, 200, 340), ((width - 8) * REACH) / 10.5 + 8);
        half = ((width - 8) * REACH) / (height - 8);
        return height;
      },
      paint(plot) {
        const { armour, show } = store.get(), now = flights[armour as Armour];
        for (const part of [...PART_NAMES].reverse()) for (const [x0, x1, y0, y1] of PARTS[part]) {
          if (part === armour) plot.region({ x0, x1, y0, y1 }, { level: 0.25 });
          plot.line([{ x: x0, y: y0 }, { x: x0, y: y1 }, { x: x1, y: y1 }, { x: x1, y: y0 }, { x: x0, y: y0 }], { thin: part !== armour });
        }
        // (Smaller where the plane is small: on a phone they would be a single stain.)
        const mark = plot.distanceX(0, 1) < 12 ? 3 : 4;
        if (show === "all") plot.points(now.filter(({ back }) => !back).flatMap(({ hits }) => hits), { shape: "cross", size: mark + 2, packed: true });
        plot.points(now.filter(({ back }) => back).flatMap(({ hits }) => hits), { size: mark, packed: true });
      },
    });
    const armour = createChoice(context, "armour", { label: t("armour"), options: ARMOURS.map((value) => ({ value, text: t(value) })) });
    armour.element.classList.add("six");
    const show = createChoice(context, "show", { label: t("show"), options: (["back", "all"] as const).map((value) => ({ value, text: t(value) })) });
    const table = createTable([t("part"), t("area"), t("seen"), t("every")]);
    root.append(armour.element, show.element, canvas);
    context.more.append(table.element);
    return () => {
      armour.update();
      show.update();
      plot.redraw();
      const now = flights[store.get().armour as Armour], seen = holes(now.filter(({ back }) => back)), every = holes(now);
      const share = (count: Record<Part, number>, part: Part) => `${number(percent(count[part] / PART_NAMES.reduce((sum, name) => sum + count[name], 0)), 0)}%`;
      table.fill(PART_NAMES.map((part) => [t(part), `${AREA[part]}%`, share(seen, part), store.get().show === "all" ? share(every, part) : "?"]));
    };
  },
  say({ store, t }) {
    const armour = store.get().armour as Armour, now = home(flights[armour]), said = t("say", { home: now, planes: PLANES });
    return armour === "none" ? said : `${said} ${t("more", { more: now - home(flights.none) })}`;
  },
  goals: { armour: ({ armour }) => home(flights[armour as Armour]) === best },
});
