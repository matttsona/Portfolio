// A plane whose two axes have the same unit, so that angles and lengths are true: arrows, shaded areas of any shape,
// lines cut at its edges.
import type { DemoContext } from "./demo";
import { createPlot, type Plot, type Point } from "./plot";

type Context = Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">;
export const pair = ([x, y]: readonly number[]): Point => ({ x, y });

export interface Plane {
  canvas: HTMLCanvasElement;
  plot: Plot;
  /** The x at the right edge: as many as fit, the y going from -reach to reach. */
  side(): number;
  /** An arrow from `from` (the centre, if left out) to `to`. */
  arrow(to: readonly number[], mark?: { from?: readonly number[]; symbol?: string; thin?: boolean; dashed?: boolean }): void;
  /** Dithered ink where `inside` says so, in columns 2 px wide. */
  shade(inside: (x: number, y: number) => boolean, level?: number): void;
  /** A curve, only where it is inside the plane. */
  trace(points: readonly (readonly number[])[], mark?: { symbol?: string; thin?: boolean; dashed?: boolean }): void;
}
const PAD = { top: 24, right: 10, bottom: 38, left: 30 };

export function createPlane(context: Context, { reach, height, labels, paint }: { reach: number; height(): number; labels: { x: string; y: string }; paint(plane: Plane): void }): Plane {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const unit = () => (canvas.clientHeight - PAD.top - PAD.bottom) / (2 * reach);
  const side = () => (canvas.clientWidth - PAD.left - PAD.right) / (2 * unit());
  const plot = createPlot(canvas, {
    x: () => ({ min: -side(), max: side(), step: 0, label: labels.x }), y: { min: -reach, max: reach, step: 0, label: labels.y },
    padding: PAD,
    // (Never so tall that the sides would come inside -reach and reach.)
    height: (width) => Math.min(height(), width - PAD.left - PAD.right + PAD.top + PAD.bottom),
    paint() {
      const whole = Math.floor(reach);
      plot.axes();
      plot.line([{ x: -side(), y: 0 }, { x: side(), y: 0 }], { thin: true });
      plot.line([{ x: 0, y: -reach }, { x: 0, y: reach }], { thin: true });
      for (const n of [-whole, whole]) {
        plot.text(sign(n), { x: n, y: -reach }, { dy: 16 });
        plot.text(sign(n), { x: -side(), y: n }, { align: "right", dy: 4 });
      }
      plot.text("0", { x: 0, y: -reach }, { dy: 16 });
      plot.text("0 ", { x: -side(), y: 0 }, { align: "right", dy: 4 });
      paint(plane);
    },
  }, context);
  const sign = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n)} `.trimEnd();
  const plane: Plane = {
    canvas, plot, side,
    arrow(to, { from = [0, 0], ...mark } = {}) {
      const dx = to[0] - from[0], dy = to[1] - from[1], long = Math.hypot(dx, dy);
      if (long < 1e-9) return plot.points([pair(to)], { size: 5, symbol: mark.symbol });
      plot.line([pair(from), pair(to)], mark);
      const head = Math.min(9 / unit(), long / 2), [ux, uy] = [dx / long, dy / long];
      const barb = (turn: number) => ({ x: to[0] - head * (ux * 0.87 - turn * uy * 0.5), y: to[1] - head * (uy * 0.87 + turn * ux * 0.5) });
      plot.line([barb(1), pair(to), barb(-1)], { ...mark, dashed: false });
    },
    shade(inside, level = 0.125) {
      // (Rows as high as two cells of the dithering; what is inside is found along each.)
      const rows = Math.max(1, Math.round((canvas.clientHeight - PAD.top - PAD.bottom) / 4)), across = Math.max(1, Math.round((2 * side() * unit()) / 4));
      const px = (i: number) => -side() + (2 * side() * i) / across, py = (j: number) => -reach + (2 * reach * j) / rows;
      for (let j = 0; j < rows; j++) {
        let from = -1;
        for (let i = 0; i <= across; i++) {
          const yes = i < across && inside(px(i + 0.5), py(j + 0.5));
          if (yes && from < 0) from = i;
          if (!yes && from >= 0) {
            plot.region({ x0: px(from), x1: px(i), y0: py(j), y1: py(j + 1) }, { level });
            from = -1;
          }
        }
      }
    },
    trace(points, mark) {
      let run: Point[] = [];
      const end = () => {
        if (run.length > 1) plot.line(run, mark);
        run = [];
      };
      for (const [x, y] of points) {
        if (Math.abs(x) <= side() && Math.abs(y) <= reach) run.push({ x, y });
        else end();
      }
      end();
    },
  };
  return plane;
}
