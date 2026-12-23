// Dragging something both ways in a plot (Plot.dragX goes sideways only). A finger that lands on the thing drags it;
// anywhere else it scrolls the page, as always.
import type { Plot, Point } from "./plot";

export interface PointDrag<T extends object> {
  /** What is under the pointer, if anything: only that can be dragged. */
  grab(at: Point, touch: boolean): T | null;
  /** Where the thing is now, in the plot's numbers. */
  from(target: T): Point;
  move(target: T, to: Point): void;
  /** A click or a tap where there is nothing to grab. */
  place?(at: Point): void;
}

export function dragPoint<T extends object>(canvas: HTMLCanvasElement, plot: Plot, { grab, from, move, place }: PointDrag<T>, signal: AbortSignal): void {
  let held: { target: T; pointer: number; start: Point; at: Point } | null = null, finger = false;
  // (The browser decides here, once, whether this finger scrolls.)
  canvas.addEventListener("touchstart", (event) => {
    finger = true;
    if (event.touches.length === 1 && event.cancelable && grab(plot.toData(event.touches[0]), true)) event.preventDefault();
  }, { signal, passive: false });
  canvas.addEventListener("pointerdown", (event) => {
    if (held || !event.isPrimary || event.button !== 0) return;
    const at = plot.toData(event), touch = event.pointerType === "touch";
    finger = touch;
    let target = grab(at, touch);
    // With the mouse the thing comes to the pointer and can be dragged from there.
    if (!target && place && !touch) {
      place(at);
      target = grab(at, false);
    }
    if (!target) return;
    held = { target, pointer: event.pointerId, start: from(target), at };
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
  }, { signal });
  canvas.addEventListener("pointermove", (event) => {
    if (!held) canvas.style.cursor = grab(plot.toData(event), false) ? "grab" : place ? "crosshair" : "";
    else if (event.pointerId === held.pointer) {
      const at = plot.toData(event);
      move(held.target, { x: held.start.x + at.x - held.at.x, y: held.start.y + at.y - held.at.y });
    }
  }, { signal });
  const drop = (event: PointerEvent) => {
    if (event.pointerId !== held?.pointer) return;
    if (event.type === "pointercancel") move(held.target, held.start);
    held = null;
    canvas.style.cursor = "";
  };
  canvas.addEventListener("pointerup", drop, { signal });
  canvas.addEventListener("pointercancel", drop, { signal });
  // (A tap: the finger has not scrolled. Not every browser says in the click what made it.)
  if (place) canvas.addEventListener("click", (event) => {
    if (finger && !grab(plot.toData(event), true)) place(plot.toData(event));
  }, { signal });
}
