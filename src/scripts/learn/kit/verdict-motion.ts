// How a verdict just given moves (Exercise.astro). Right: the tick is drawn while the green spreads over the answer,
// its front dithered like everything here. Wrong: the cross is drawn and the answer shakes, a little and briefly.
// The reason under them opens as part of the same motion: what follows slides down instead of jumping.
//
// The page is in its final state from the start and each animation only leads there, so wherever one is cut short
// (the answer changes, the language, the page) the result is what is left. Transforms, a clip and the pen's stroke:
// nothing is laid out while it moves. Only for a verdict just given, never for one that comes back with the page.
import { BAYER4 } from "../../manifest/symbol/render";

/** The words are there at once: this is all the reader's eye waits for (ms). */
const DRAW = 280, SPREAD = 420, SHAKE = 380, OPEN = 400;
/** `--ease-out` of global.css. */
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** One cell of the grain, as in paper-cover.ts, and the tiles in the front of the green. */
const CELL = 3, TILE = 4 * CELL, RISE = 3, FALL = 8, TILES = RISE + FALL;

interface Motion {
  /** The sign and the answer: they start again if the button is pressed again. */
  marks: Animation[];
  /** The reason opening: it goes on. */
  opening: Animation[];
  layers: HTMLElement[];
}
const playing = new Map<HTMLElement, Motion>();
let calm: MediaQueryList | undefined;

let front: string | undefined;
/** A strip of tiles, as a mask: more and more cells from behind, over the green already there, then fewer and fewer. */
function frontMask(): string {
  if (front) return front;
  let cells = "";
  for (let tile = 0; tile < TILES; tile++) {
    const kept = 16 * (tile < RISE ? (tile + 1) / (RISE + 1) : 1 - (tile - RISE + 1) / (FALL + 1));
    BAYER4.forEach((row, y) => row.forEach((threshold, x) => {
      if (threshold < kept) cells += `M${tile * TILE + x * CELL} ${y * CELL}h${CELL}v${CELL}h-${CELL}z`;
    }));
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${TILES * TILE}" height="${TILE}" shape-rendering="crispEdges"><path d="${cells}"/></svg>`;
  return (front = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
}

function layer(kind: string, parent: HTMLElement): HTMLElement {
  const el = document.createElement("span");
  el.dataset.verdictLayer = kind;
  el.setAttribute("aria-hidden", "true");
  parent.append(el);
  return el;
}

/** Ends what moves in this form, or everywhere: what is left is the result. */
export function endVerdict(form?: HTMLElement): void {
  for (const [el, { marks, opening, layers }] of [...playing]) {
    if (form && el !== form) continue;
    playing.delete(el);
    for (const animation of [...marks, ...opening]) animation.cancel();
    for (const item of layers) item.remove();
    delete el.dataset.spreading;
  }
}

/** `answer`: what the reader answered. `height`: the form's before the verdict was written. */
export function playVerdict(form: HTMLElement, verdict: "right" | "wrong", answer: HTMLElement | null, height: number): void {
  if (!calm) {
    calm = matchMedia("(prefers-reduced-motion: reduce)");
    calm.addEventListener("change", ({ matches }) => matches && endVerdict());
  }
  if (calm.matches) return endVerdict();

  const before = playing.get(form);
  if (before) {
    for (const animation of before.marks) animation.cancel();
    for (const item of before.layers.filter((item) => item.dataset.verdictLayer === "spread")) item.remove();
  }
  const motion: Motion = { marks: [], opening: before?.opening ?? [], layers: before?.layers.filter((item) => item.isConnected) ?? [] };
  delete form.dataset.spreading;
  playing.set(form, motion);

  // Everything is measured first: from here on nothing asks for a layout.
  const grown = form.getBoundingClientRect().height - height, width = answer?.offsetWidth ?? 0;
  const below = grown > 1 ? following(form, grown) : [];

  const move = (group: Animation[], el: Element, name: string, frames: Keyframe[], duration: number, easing = EASE, delay = 0) => {
    const animation = el.animate(frames, { duration, easing, delay, fill: "backwards", id: `verdict-${name}` });
    group.push(animation);
    animation.onfinish = () => {
      if (playing.get(form) === motion && [...motion.marks, ...motion.opening].every(({ playState }) => playState === "finished")) endVerdict(form);
    };
    return animation;
  };

  const strokes = [...form.querySelectorAll(`[data-verdict="${verdict}"] path`)];
  strokes.forEach((path, i) => {
    const each = DRAW / strokes.length;
    move(motion.marks, path, "sign", [{ strokeDasharray: "1 1", strokeDashoffset: 1 }, { strokeDasharray: "1 1", strokeDashoffset: 0 }], each, "ease-out", each * i);
  });

  if (answer && verdict === "wrong") {
    move(motion.marks, answer, "shake", [0, -7, 6, -4, 3, -1, 0].map((x) => ({ transform: `translateX(${x}px)` })), SHAKE, "linear");
  } else if (answer) {
    const room = layer("spread", answer), wash = document.createElement("span"), edge = document.createElement("span");
    motion.layers.push(room);
    form.dataset.spreading = "";
    const mask = `${frontMask()} 0 0 / ${TILES * TILE}px ${TILE}px repeat-y`;
    // The last move takes the whole front out on the right, so the green begins as far out on the left.
    wash.style.left = `${-RISE * TILE}px`;
    wash.style.width = `calc(100% + ${RISE * TILE}px)`;
    edge.style.width = `${TILES * TILE}px`;
    edge.style.left = `calc(100% - ${RISE * TILE}px)`;
    edge.style.setProperty("mask", mask);
    edge.style.setProperty("-webkit-mask", mask);
    wash.append(edge);
    room.append(wash);
    // By whole tiles: the cells light up where they are, they do not slide.
    const tiles = Math.ceil(width / TILE) + TILES, steps = 50;
    const at = (i: number) => (RISE - Math.round(tiles * (1 - i / steps) ** 3)) * TILE;
    move(motion.marks, wash, "spread", Array.from({ length: steps + 1 }, (_, i) => ({ transform: `translateX(${at(i)}px)`, easing: "step-end" })), SPREAD, "linear");
  }

  if (grown > 1) {
    const line = layer("edge", form);
    motion.layers.push(line);
    const up = [{ transform: `translateY(${-grown}px)` }, { transform: "none" }];
    move(motion.opening, form, "open", [{ clipPath: `inset(-8px -8px ${grown}px -8px)` }, { clipPath: "inset(-8px -8px 0px -8px)" }], OPEN);
    for (const el of [line, ...below]) move(motion.opening, el, "open", up, OPEN);
  }
}

/** What comes after the form in the page and is, or was, in view: with the form taller, it is all further down. */
function following(form: HTMLElement, grown: number): HTMLElement[] {
  const root = form.closest("[data-learn]"), found: HTMLElement[] = [];
  for (let el: HTMLElement | null = form; el && el !== root; el = el.parentElement) {
    for (let next = el.nextElementSibling; next; next = next.nextElementSibling) {
      if (!(next instanceof HTMLElement) || !next.getClientRects().length) continue;
      const { position } = getComputedStyle(next);
      if (position === "fixed" || position === "sticky") continue;
      if (next.getBoundingClientRect().top - grown > innerHeight) break;
      found.push(next);
    }
  }
  return found;
}
