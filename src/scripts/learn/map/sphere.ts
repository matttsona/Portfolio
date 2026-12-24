// The words of a lesson on a sphere, dithered in its course's ink. It comes in turning and stops by itself; then the
// reader turns it. Nothing runs while it stands still. The words are ordinary buttons (CourseMap.astro): the one
// reached with the keyboard comes in front.
import { gsap } from "gsap";
import { bayer } from "../../hub/harbour/dither";
import { facing, spots, turned, type Spot, type Turn } from "./geometry";

/** px of the screen for each grain of the ball. */
const GRAIN = 3;
/** Radians for a px of drag, and how long it goes on by itself (seconds). */
const BY_PX = 0.0075, GOES_ON = 0.9;
/** The lines that turn with it: so many around, so many from pole to pole. */
const MERIDIANS = 12, PARALLELS = 8;
/** px before a press on a word becomes a drag. */
const SLOP = 6;

export interface Sphere {
  /** `still`: as if it had been open already. */
  open(lesson: string, from: { x: number; y: number } | null, still?: boolean): void;
  /** Brings a word in front. */
  show(word: string, still?: boolean): void;
  /** Goes back to where it came from; `done` once it is out of sight. */
  close(to: { x: number; y: number } | null, done: () => void): void;
  readonly shown: string | null;
}

export function createSphere(root: HTMLElement, choose: (word: string) => void, calm: () => boolean, signal: AbortSignal): Sphere {
  const canvas = root.querySelector<HTMLCanvasElement>("[data-ball]")!, pen = canvas.getContext("2d")!;
  const lists = [...root.querySelectorAll<HTMLElement>("[data-words]")];
  const turn: Turn = { yaw: 0, pitch: 0 }, size = { by: 1 };
  let list: HTMLElement | null = null, items: { element: HTMLElement; spot: Spot; width: number; height: number }[] = [];
  let radius = 0, center = { x: 0, y: 0 }, ink = "", picture: ImageData | null = null;

  /**
   * The colour as the stylesheet writes it: the canvas takes it as it is. (Never read back from a canvas: a browser that
   * guards its reader's privacy answers with a colour of its own.) On a page just swapped in it may still be on its way.
   */
  function readInk(): void {
    if (!list || signal.aborted) return;
    ink = getComputedStyle(document.documentElement).getPropertyValue(`--course-${list.dataset.ink}`).trim();
    if (!ink) requestAnimationFrame(() => {
      readInk();
      if (ink) measure();
    });
  }
  function measure(): void {
    if (!list) return;
    const { clientWidth: width, clientHeight: height } = root;
    items.forEach((item) => Object.assign(item, { width: item.element.offsetWidth, height: item.element.offsetHeight }));
    // The way back is above the ball. On a narrow stage the words at its sides lean in, not out.
    radius = Math.max(70, Math.min(width / 2 - (width < 560 ? 26 : 70), (height - 60) / 2 - 24, 250));
    root.toggleAttribute("data-small", radius < 170);
    center = { x: width / 2, y: height / 2 + 18 };
    const across = Math.ceil((radius * 2) / GRAIN);
    Object.assign(canvas, { width: across, height: across });
    Object.assign(canvas.style, { width: `${across * GRAIN}px`, height: `${across * GRAIN}px`, left: `${center.x - (across * GRAIN) / 2}px`, top: `${center.y - (across * GRAIN) / 2}px` });
    picture = pen.createImageData(across, across);
    draw();
  }
  function draw(): void {
    if (!list || !picture) return;
    const across = picture.width, half = across / 2, { data } = picture;
    const [sy, cy, sp, cp] = [Math.sin(turn.yaw), Math.cos(turn.yaw), Math.sin(turn.pitch), Math.cos(turn.pitch)];
    for (let row = 0, at = 0; row < across; row++) for (let column = 0; column < across; column++, at += 4) {
      const x = (column + 0.5 - half) / half, y = (row + 0.5 - half) / half, square = x * x + y * y;
      data[at + 3] = 0;
      if (square > 1) continue;
      const z = Math.sqrt(1 - square);
      // Light from the upper left, and an edge that closes the shape.
      let level = 0.06 + 0.34 * Math.max(0, 0.35 + 0.55 * x + 0.6 * y - 0.35 * z) + (square > 0.95 ? 0.5 : 0);
      // The place of the ball that is here now (turned(), the other way round), for the lines that turn with it.
      const deep = z * cp - y * sp, up = y * cp + z * sp, side = x * cy - deep * sy, ahead = deep * cy + x * sy;
      const around = Math.sqrt(Math.max(0, 1 - up * up));
      const meridian = Math.abs((((Math.atan2(side, ahead) / (2 * Math.PI)) * MERIDIANS + MERIDIANS * 2) % 1) - 0.5) * ((2 * Math.PI) / MERIDIANS) * around;
      const parallel = Math.abs((((Math.asin(Math.max(-1, Math.min(1, up))) / Math.PI) * PARALLELS + PARALLELS * 2) % 1) - 0.5) * (Math.PI / PARALLELS);
      if (Math.min(meridian, parallel) < (0.75 / half) / Math.max(0.35, z)) level += 0.45;
      if (bayer(column, row) >= level * 64) continue;
      data[at + 3] = 255;
    }
    pen.putImageData(picture, 0, 0);
    // The grains take the ink, and only they.
    pen.globalCompositeOperation = "source-in";
    pen.fillStyle = ink || "transparent";
    pen.fillRect(0, 0, across, across);
    canvas.style.transform = size.by === 1 ? "" : `scale(${size.by})`;
    for (const { element, spot, width, height } of items) {
      const { x, y, z } = turned(spot, turn), top = center.y + y * radius * size.by - height / 2;
      const left = Math.max(4, Math.min(root.clientWidth - width - 4, center.x + x * radius * size.by - width / 2));
      element.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)${size.by === 1 ? "" : ` scale(${size.by.toFixed(3)})`}`;
      element.style.zIndex = String(Math.round((z + 1) * 100));
      element.toggleAttribute("data-behind", z < 0);
    }
  }
  function turnTo(to: Turn, seconds: number): void {
    gsap.killTweensOf(turn);
    if (!seconds || calm()) {
      Object.assign(turn, to);
      draw();
    } else gsap.to(turn, { ...to, duration: seconds, ease: "power3.out", onUpdate: draw });
  }

  // ---- The reader's hand ----
  let held: { pointer: number; x: number; y: number; far: boolean; last: number; speed: { yaw: number; pitch: number } } | null = null, dragged = false;
  const limit = (pitch: number) => Math.max(-1.2, Math.min(1.2, pitch));
  root.addEventListener("pointerdown", (event) => {
    dragged = false;
    if (held || !event.isPrimary || event.button !== 0 || (event.target as Element).closest("[data-back]")) return;
    gsap.killTweensOf(turn);
    held = { pointer: event.pointerId, x: event.clientX, y: event.clientY, far: false, last: event.timeStamp, speed: { yaw: 0, pitch: 0 } };
  }, { signal });
  root.addEventListener("pointermove", (event) => {
    if (event.pointerId !== held?.pointer) return;
    const x = event.clientX - held.x, y = event.clientY - held.y;
    if (!held.far) {
      if (Math.hypot(x, y) < SLOP) return;
      held.far = dragged = true;
      root.setPointerCapture(event.pointerId);
    }
    const seconds = Math.max(0.004, (event.timeStamp - held.last) / 1000), before = turn.pitch;
    turn.yaw += x * BY_PX;
    turn.pitch = limit(turn.pitch - y * BY_PX);
    Object.assign(held, { x: event.clientX, y: event.clientY, last: event.timeStamp, speed: { yaw: (x * BY_PX) / seconds, pitch: (turn.pitch - before) / seconds } });
    draw();
  }, { signal });
  const drop = (event: PointerEvent) => {
    if (event.pointerId !== held?.pointer) return;
    const { far, speed, last } = held;
    held = null;
    // (Held still before letting go: it stays there.)
    if (far && event.type === "pointerup" && event.timeStamp - last < 60 && !calm()) turnTo({ yaw: turn.yaw + gsap.utils.clamp(-6, 6, speed.yaw) * 0.25, pitch: limit(turn.pitch + gsap.utils.clamp(-3, 3, speed.pitch) * 0.2) }, GOES_ON);
  };
  root.addEventListener("pointerup", drop, { signal });
  root.addEventListener("pointercancel", drop, { signal });
  root.addEventListener("click", (event) => {
    const word = (event.target as Element).closest<HTMLElement>("[data-word-of]");
    if (!word || dragged) return;
    choose(word.dataset.wordOf!);
    bring(word);
  }, { signal });
  root.addEventListener("focusin", ({ target }) => {
    const word = (target as Element).closest<HTMLElement>("[data-word-of]");
    if (word?.matches(":focus-visible")) bring(word);
  }, { signal });
  function bring(word: HTMLElement, still = false): void {
    const item = items.find(({ element }) => element.contains(word));
    if (item) turnTo(facing(item.spot, turn), still ? 0 : 0.7);
  }

  const sizes = new ResizeObserver(() => measure());
  sizes.observe(root);
  const theme = new MutationObserver(() => {
    readInk();
    measure();
  });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "lang"] });
  signal.addEventListener("abort", () => {
    sizes.disconnect();
    theme.disconnect();
    gsap.killTweensOf([turn, size, root]);
  }, { once: true });

  const away = (to: { x: number; y: number } | null) => (to ? { x: to.x - center.x, y: to.y - center.y } : { x: 0, y: 0 });
  return {
    get shown() {
      return list?.dataset.words ?? null;
    },
    show(word, still) {
      const element = root.querySelector<HTMLElement>(`[data-word-of="${CSS.escape(word)}"]`);
      if (element) bring(element, still);
    },
    open(lesson, from, still) {
      gsap.killTweensOf([turn, size, root]);
      gsap.set(root, { clearProps: "transform,opacity" });
      for (const one of lists) one.hidden = one.dataset.words !== lesson;
      list = lists.find((one) => one.dataset.words === lesson) ?? null;
      root.hidden = !list;
      if (!list) return;
      const all = [...list.children] as HTMLElement[], places = spots(all.length);
      items = all.map((element, i) => ({ element, spot: places[i], width: 0, height: 0 }));
      const rest = facing(places[0], { yaw: 0, pitch: 0 });
      Object.assign(turn, { yaw: rest.yaw, pitch: 0.18 });
      size.by = 1;
      readInk();
      measure();
      if (still || calm()) return;
      gsap.from(turn, { yaw: turn.yaw - 2.4, duration: 1.8, ease: "power3.out", onUpdate: draw });
      gsap.from(size, { by: 0.12, duration: 0.7, ease: "power3.out", onUpdate: draw });
      gsap.from(root, { ...away(from), opacity: 0, duration: 0.6, ease: "power3.out", clearProps: "transform,opacity" });
    },
    close(to, done) {
      const end = () => {
        gsap.set(root, { clearProps: "transform,opacity" });
        root.hidden = true;
        list = null;
        items = [];
        done();
      };
      gsap.killTweensOf([turn, size, root]);
      if (calm()) return end();
      gsap.to(size, { by: 0.12, duration: 0.35, ease: "power2.in", onUpdate: draw });
      gsap.to(root, { ...away(to), opacity: 0, duration: 0.35, ease: "power2.in", onComplete: end });
    },
  };
}
