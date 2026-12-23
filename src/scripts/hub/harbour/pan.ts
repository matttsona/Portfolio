// Horizontal drag on the harbour's stage, for views narrower than the town (phones, portrait tablets).
// A press becomes a pan once it travels THRESHOLD px mostly sideways; a mostly vertical travel gives the
// gesture up for good (the stage is touch-action: pan-y pinch-zoom, so the browser keeps those, and two fingers). Only
// then is the pointer captured, so a plain tap keeps its target and follows its link; the click that ends
// a pan is swallowed. The scene reads the travel each frame and coasts on the release velocity.

/** Travel (px) before a press is a pan rather than a tap. */
const THRESHOLD = 8;
/** Release velocity is measured over the last stretch of the gesture (ms). */
const WINDOW = 90;

export interface PanHooks {
  /** False when the view holds the whole town: presses are ignored. */
  enabled(): boolean;
  start(): void;
  /** Horizontal pointer velocity at release, px/s (0 when the pointer had stopped). */
  end(velocity: number): void;
}

export interface Pan {
  readonly active: boolean;
  /** Horizontal travel (CSS px) since the last call. */
  take(): number;
}

export function createPan(surface: HTMLElement, hooks: PanHooks, signal: AbortSignal): Pan {
  const options = { signal };
  let pointer: number | null = null;
  let active = false;
  let swallow = false;
  let originX = 0, originY = 0, lastX = 0, pending = 0;
  let samples: { t: number; x: number }[] = [];

  surface.addEventListener("pointerdown", (event) => {
    if (pointer !== null || !event.isPrimary || event.button !== 0 || !hooks.enabled()) return;
    pointer = event.pointerId;
    originX = lastX = event.clientX;
    originY = event.clientY;
    samples = [{ t: event.timeStamp, x: event.clientX }];
    swallow = false;
  }, options);

  window.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pointer) return;
    if (!active) {
      const dx = event.clientX - originX, dy = event.clientY - originY;
      if (Math.hypot(dx, dy) <= THRESHOLD) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        pointer = null; // a vertical gesture: never a pan
        return;
      }
      active = swallow = true;
      try {
        surface.setPointerCapture(event.pointerId);
      } catch {
        // The pointer already ended: the pan still runs on the window's events.
      }
      surface.setAttribute("data-panning", "");
      hooks.start();
    }
    pending += event.clientX - lastX;
    lastX = event.clientX;
    samples.push({ t: event.timeStamp, x: lastX });
    while (samples.length > 2 && event.timeStamp - samples[0].t > WINDOW) samples.shift();
  }, options);

  const finish = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    if (!active) return;
    active = false;
    surface.removeAttribute("data-panning");
    const first = samples[0];
    const span = event.timeStamp - first.t;
    const moving = event.type === "pointerup" && span > 0 && event.timeStamp - samples[samples.length - 1].t < WINDOW;
    hooks.end(moving ? ((lastX - first.x) / span) * 1000 : 0);
    // A click, if the browser sends one for this gesture, arrives before this timer.
    setTimeout(() => (swallow = false), 0);
  };
  window.addEventListener("pointerup", finish, options);
  window.addEventListener("pointercancel", finish, options);

  surface.addEventListener("click", (event) => {
    if (!swallow) return;
    swallow = false;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true, signal });
  surface.addEventListener("dragstart", (event) => event.preventDefault(), options);

  return {
    get active() {
      return active;
    },
    take() {
      const moved = pending;
      pending = 0;
      return moved;
    },
  };
}
