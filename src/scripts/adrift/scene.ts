// "Fuori rotta": who has the address wrong is off the map, on the open sea (pages/404.astro). One canvas behind
// the heading and the link: the harbour's sky and sea without the island, 404 afloat in letters, the lighthouse
// far on the horizon. The pictures are art.ts and digits.ts, where they go is layout.ts, a frame is frame.ts;
// here is what happens when: the sea composes itself out of its grains, as the harbour does (arrival.ts), the
// letters come out of the water, the light begins to turn.
//
// One callback on gsap.ticker while something moves and can be seen. What it costs, and what is done about it:
// the arrival has its parts one after the other, and nothing else moves until it is over, so that the sea is a
// picture all along; afterwards a frame is drawn 30 times a second, twice that while letters are on the move,
// never more, however fast the screen; a device that stays slow gets half of them until it is not (strained), and
// an arrival that would crawl is cut short. Nothing is drawn while About covers the page. Under reduced motion the same scene stands still, and the pause button stops it.
// If anything fails the error is logged and what is left is whole: the still scene, or the words alone.
import type { PageFeature } from "../page-features";
import { Composition, seaOrder } from "../hub/harbour/arrival";
import { PatternCache } from "../hub/harbour/dither";
import { canvasCorner, devicePixelsPerUnit } from "../hub/harbour/iso";
import { readPalette, type Palette } from "../hub/harbour/layers";
import { pause as breathe, sliced } from "../hub/harbour/slices";
import { FOCUS, MIN_ROWS } from "../hub/harbour/world";
import { busy, moving as sceneMoving } from "../page-busy";
import { gsap, MOTION_OK, onLanguageChange } from "../manifest/motion";
import { paintSky, paintTower, paintWater, surface, tint, type Art } from "./art";
import { clearing, readLettering, type Lettering } from "./clearing";
import { Digits, FORMED } from "./digits";
import { drawBoat, drawFloating, drawLamp, drawPassing, drawSea, type Moment, type Scenery } from "./frame";
import { placeAll, type Place, type Rect } from "./layout";
import type { Light } from "./light";
import { Wake } from "./wake";

/** What the digits are written with. */
const TEXT = { it: "FUORIROTTA", en: "OFFCOURSE" } as const;
/** Seconds: how long the sea's grains take to reach its edges; when the letters start to come; all there. */
const SPREAD = 0.42, LETTERS = 0.48;
export const ARRIVED = LETTERS + FORMED;
/** However slow the device, it is all there after this long (s); a frame moves the arrival on by this much at most (s); work on the grains in a frame (ms). */
const MOST = 2.4, FRAME = 1 / 24, SLICE = 6;
/** Seconds a turn of the light takes. It starts just before the first digit, so that the first pass is seen. */
const TURN = 12, STARTS = 2.15;
/** Frames are this far apart (s), on average: ambient ones, those of a strained device, and those while letters move. One may come `EARLY` (a screen's frames are not even). */
const AMBIENT = 1 / 30, STRAINED = 1 / 15, QUICK = 1 / 60, EARLY = 0.004;
/**
 * A device is strained when the frame after a drawn one comes later than `by` (s), on average over some, and goes on
 * like that for `lasts` (s); not counting the first `from` s, when the page has just loaded. It no longer is when
 * they have come within `timely` for `rests` s: twice as long each time it is strained again, up to `most`. (A
 * screen held at 30 frames a second, by a phone saving its battery, is timely.)
 */
const LATE = { by: 0.042, timely: 0.036, over: 10, from: 2, lasts: 3, rests: 4, most: 60 } as const;
/** An arrival crawls when so many of its frames in a row are this late (s): then everything is there at once. */
const CRAWLS = { by: 0.07, frames: 5 } as const;
/** How far the wake is felt (CSS px): a share of the digits' height, within bounds. */
const FELT = { share: 0.2, least: 26, most: 60 } as const;
/** The words' type is waited for this long (ms): the sky is laid out round them. */
const TYPE = 400;

/** The test build's view of the scene (`--mode test`); production drops it. */
export interface AdriftProbe {
  state(): { strained: boolean; arrival: "waiting" | "coming" | "done"; ticking: boolean; motion: boolean; paused: boolean; time: number; place: Place; digits: Rect; astray: boolean; light: number | null; frames: number; scriptMs: number; slices: number[] };
  /** Holds the arrival at a time (s) from its start; null lets it go on. */
  hold(seconds: number | null): void;
  /** Turns the light to a digit, or away from them all. */
  shine(digit: 0 | 1 | 2 | null): void;
}
declare global {
  interface HTMLElement {
    adriftProbe?: AdriftProbe;
  }
}

export function mountScene(root: HTMLElement): PageFeature {
  const stage = root.querySelector<HTMLElement>("[data-adrift-stage]");
  const canvas = root.querySelector<HTMLCanvasElement>("[data-adrift-canvas]");
  const words = root.querySelector<HTMLElement>("[data-adrift-words]");
  const button = root.querySelector<HTMLButtonElement>("[data-harbour-pause]");
  const context = canvas?.getContext("2d");
  const heading = words?.querySelector("h1"), link = words?.querySelector("a");
  if (!stage || !canvas || !words || !heading || !link || !context) return { root, destroy() {} };
  const pen = context, view = canvas;

  const lifecycle = new AbortController(), options = { signal: lifecycle.signal };
  const query = matchMedia(MOTION_OK);
  let motion = query.matches, paused = false, onScreen = true, ticking = false, dirty = true, shown = false;
  let palette: Palette = readPalette(root);
  /** The same whatever the size; and the ink it is in. */
  let water: (Pick<Art, "boat" | "sea"> & { ink: string }) | null = null;
  let scenery: Scenery | null = null;
  let making: AbortController | null = null;
  /** What the scenery was made for. */
  let made = "";
  let arrival: "waiting" | "coming" | "done" = motion ? "waiting" : "done";
  let composition: Composition | null = null;
  /** The sea and the boat, which stand still during the arrival. */
  let backdrop: HTMLCanvasElement | null = null;
  let strained = false, late = 0, counted = 0, turning = 0, rests: number = LATE.rests, drew = false, crawled = 0;
  let clock = 0, startedAt = 0, held: number | null = null;
  let time = 0, turned = 0, last = 0, drawnAt = -Infinity;
  let covered = false;
  /** Says that nothing moves any more (page-busy.ts). */
  let stopped = () => {};
  let shone: number | null = null; // the probe's
  const stats = { frames: 0, total: 0, slices: [] as number[] };
  /** The arrival is over, or there is none. */
  const settled = busy();
  const lively = () => motion && !paused;

  // --- Making it ------------------------------------------------------------------------------------------
  const patternsOf = (art: Pick<Art, "sea">) => art.sea.map((look) => look.map((tile) => pen.createPattern(tile, "repeat")!));

  function measure(): { place: Place; corner: { x: number; y: number }; lettering: Lettering } | null {
    const box = stage!.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (box.width < 1 || box.height < 1) return null;
    // The harbour's own dots; but there is no world to fill the screen with here, so a tall phone does not need
    // them larger. No finer than half a CSS px.
    const pixel = Math.max(Math.ceil(dpr / 2), devicePixelsPerUnit(box, dpr, { width: Infinity, height: Infinity }, FOCUS, MIN_ROWS)), unit = pixel / dpr;
    const within = (rect: DOMRect): Rect => ({ left: rect.left - box.left, top: rect.top - box.top, right: rect.right - box.left, bottom: rect.bottom - box.top });
    const shown = [...words!.children].map((child) => within(textBox(child))).filter((r) => r.right > r.left);
    const room: Rect = {
      left: Math.min(...shown.map((r) => r.left)), top: Math.min(...shown.map((r) => r.top)),
      right: Math.max(...shown.map((r) => r.right)), bottom: Math.max(...shown.map((r) => r.bottom)),
    };
    const pause = button && !button.hidden ? within(button.getBoundingClientRect()) : null;
    return { place: placeAll({ cols: Math.ceil((box.width * dpr) / pixel), rows: Math.ceil((box.height * dpr) / pixel), unit }, room, pause), corner: canvasCorner(box, dpr), lettering: readLettering(heading!, link!, box) };
  }

  /** Lays the scene out and paints it, in slices; what is on the canvas stays there until it is ready. */
  async function make(): Promise<void> {
    const measured = measure();
    if (!measured) return;
    palette = readPalette(root);
    const { place, corner, lettering } = measured, text = TEXT[document.documentElement.lang === "en" ? "en" : "it"];
    const wanted = JSON.stringify([place, corner, text, lettering]);
    if (wanted === made) return;
    made = wanted;
    making?.abort();
    const job = (making = new AbortController()), ink = palette.ink;
    try {
      const family = getComputedStyle(root).getPropertyValue("--font-mono") || "monospace";
      const first = scenery === null;
      const next = await sliced((function* () {
        if (water?.ink !== ink) water = { ...(yield* paintWater(ink)), ink };
        const sky = yield* paintSky(place, yield* clearing(lettering, place), ink), tower = yield* paintTower(place.tower.shrink, ink);
        // (Their letters come out of the water once.)
        const digits = yield* Digits.make(place, family, text, ink, !first || arrival === "done");
        return { boat: water.boat, sea: water.sea, ...sky, ...tower, digits };
      })(), job.signal, stats.slices);
      if (!next || job.signal.aborted) return;
      const { digits, ...art } = next, old = scenery;
      scenery = {
        place, art, digits, sea: old?.sea ?? patternsOf(art), wake: new Wake(place.unit), veil: { canvas: surface(place.cols, place.rows - place.horizon), made: Infinity, bands: [] }, warm: palette.warm, ink,
        patterns: old?.patterns ?? new PatternCache(surface(1, 1).getContext("2d")!, surface), day: document.documentElement.dataset.theme === "light",
      };
      old?.digits.destroy();
      if (old) old.veil.canvas.width = 0;
      // (Another theme meanwhile.)
      if (palette.ink !== ink) recolour();
      dropBackdrop();
      view.width = place.cols;
      view.height = place.rows;
      Object.assign(view.style, { left: `${corner.x}px`, top: `${corner.y}px`, width: `${place.cols * place.unit}px`, height: `${place.rows * place.unit}px` });
      if (!first || !(await arrive(job.signal))) whole();
      if (job.signal.aborted) return;
      making = null;
      shown = true;
      draw();
      root.setAttribute("data-adrift-live", "");
      wake();
    } catch (error) {
      if (!lifecycle.signal.aborted) fail(error);
    }
  }

  /** The theme's colours: everything is one ink, so it is only laid over it. */
  function recolour(): void {
    if (!scenery) return;
    const { art, digits, patterns } = scenery;
    for (const picture of [art.sky, art.tower.ink, art.tower.body, ...art.boat.flatMap(({ ink, body }) => [ink, body]), ...art.sea.flat()]) tint(picture, palette.ink);
    digits.recolour(palette.ink);
    patterns.clear();
    scenery.veil.made = Infinity;
    dropBackdrop();
    if (water) water.ink = palette.ink;
    Object.assign(scenery, { ink: palette.ink, warm: palette.warm, sea: patternsOf(art), day: document.documentElement.dataset.theme === "light" });
  }

  // --- Coming -----------------------------------------------------------------------------------------------
  /** The sea is to compose itself: it is drawn whole once, for its grains, and goes before it is seen. False if it is not to. */
  async function arrive(signal: AbortSignal): Promise<boolean> {
    // (Each a task of its own: the scene's colours, just laid; the sea; its grains.)
    await breathe();
    if (signal.aborted || arrival === "done") return false;
    const { place } = scenery!;
    attempt(() => {
      backdrop = surface(view.width, view.height);
      const to = backdrop.getContext("2d")!;
      drawSea(to, scenery!, 0);
      drawBoat(to, scenery!, { time: 0, light: null, letters: 0 });
    });
    await breathe();
    if (signal.aborted || !waiting()) return false;
    attempt(() => {
      composition = new Composition(backdrop!, palette, seaOrder(place.horizon, place.rows), SPREAD * 1000, true);
    });
    return waiting();
  }
  const waiting = () => arrival === "waiting";
  /** Work of the arrival's. Should it go wrong, all of the scene is there without it. */
  function attempt(work: () => void): void {
    try {
      work();
    } catch (error) {
      console.error(error);
      whole();
    }
  }
  /** Everything is in its place, now. */
  function whole(): void {
    arrival = "done";
    composition = null;
    dropBackdrop();
    scenery?.digits.settle();
    dirty = true;
    settled();
  }
  function stepArrival(now: number, seconds: number): void {
    if (arrival === "waiting") {
      let ready = false;
      attempt(() => (ready = !composition || composition.prepare(SLICE)));
      if (!ready || arrival !== "waiting") return;
      arrival = "coming";
      startedAt = now;
    } else {
      crawled = seconds > CRAWLS.by ? crawled + 1 : 0;
      if (crawled >= CRAWLS.frames && held === null) return whole();
      clock = now - startedAt > MOST ? Infinity : clock + Math.min(seconds, FRAME);
    }
    if (held === null && clock >= ARRIVED) whole();
  }
  /** The visitor does something: the page they do it on is there. */
  const hurry = () => {
    if (arrival === "done" || !scenery || held !== null) return;
    whole();
    wake();
  };
  for (const type of ["pointerdown", "click", "wheel", "keydown", "touchstart"] as const) window.addEventListener(type, hurry, { capture: true, passive: true, signal: lifecycle.signal });

  // --- Frames -------------------------------------------------------------------------------------------------
  function light(): Light | null {
    if (!scenery || arrival !== "done") return null;
    const { tower, horizon, digits } = scenery.place, x = tower.x, y = horizon;
    const towards = (i: number) => {
      const { left, right } = scenery!.digits.span(i);
      return Math.atan2((digits.foot - y) * 2, (left + right) / 2 - x);
    };
    // At rest it lies on the middle digit.
    return { x, y, angle: shone ?? (motion ? STARTS - (turned / TURN) * Math.PI * 2 : towards(1)) };
  }
  const moment = (): Moment => ({ time, light: light(), letters: arrival === "done" ? Infinity : Math.max(-1, (held ?? clock) - LETTERS) });

  function dropBackdrop(): void {
    if (backdrop) backdrop.width = 0;
    backdrop = null;
  }
  function draw(): void {
    if (!scenery) return;
    // (Nothing has come yet: bare paper.)
    if (arrival === "waiting") return pen.clearRect(0, 0, view.width, view.height);
    const now = moment(), composing = composition !== null && !composition.over;
    if (backdrop) {
      pen.clearRect(0, 0, view.width, view.height);
      if (!composing) pen.drawImage(backdrop, 0, 0);
      else {
        attempt(() => composition!.draw(pen, (held ?? clock) * 1000));
        if (!composition) return draw(); // it went wrong: whole, instead
      }
    } else {
      drawSea(pen, scenery, time);
      drawPassing(pen, scenery, now);
    }
    drawFloating(pen, scenery, now, !composing);
    drawLamp(pen, scenery, now.light);
  }

  const canTick = () => shown && onScreen && !covered && !document.hidden && !lifecycle.signal.aborted;
  const moving = () => arrival !== "done" || (lively() && (scenery!.digits.busy || scenery!.wake.busy));
  const still = () => !lively() && !dirty && arrival === "done";

  function count(change: 1 | -1): void {
    if (import.meta.env.MODE !== "test") return;
    const counted = window as { adriftTickers?: number };
    counted.adriftTickers = (counted.adriftTickers ?? 0) + change;
  }
  function wake(): void {
    if (ticking || !canTick() || still()) return;
    ticking = true;
    drew = false;
    last = performance.now() / 1000;
    gsap.ticker.add(tick);
    stopped = sceneMoving();
    count(1);
  }
  function sleep(): void {
    if (!ticking) return;
    ticking = false;
    gsap.ticker.remove(tick);
    stopped();
    count(-1);
  }

  function tick(): void {
    if (!canTick()) return sleep();
    const started = performance.now(), now = started / 1000, seconds = Math.min(0.1, Math.max(0, now - last));
    last = now;
    try {
      if (arrival !== "done") stepArrival(now, seconds);
      if (drew && arrival === "done") strain(seconds);
      drew = false;
      if (lively() && arrival === "done") {
        time += seconds;
        turned += seconds;
        scenery!.wake.step(seconds);
      }
      scenery!.digits.step(seconds, moment().letters);
      const every = moving() ? QUICK : strained ? STRAINED : AMBIENT, due = now - drawnAt >= every - EARLY;
      if (arrival !== "waiting" && (dirty || due)) {
        draw();
        // (Counted from when it was due, not from when the screen had a frame for it: they are as many as they should be.)
        drawnAt = due && now - drawnAt < every * 2 ? drawnAt + every : now;
        drew = true;
        dirty = false;
      }
    } catch (error) {
      return fail(error);
    }
    stats.frames++;
    stats.total += performance.now() - started;
    if (still()) sleep();
  }

  /** The frame after a drawn one has come so late: too late for long, and fewer are drawn, until they have been timely for long. */
  function strain(seconds: number): void {
    if (time < LATE.from) return void (turning = time);
    late += (seconds - late) / Math.min(++counted, LATE.over);
    if (strained ? late > LATE.timely : late < LATE.by) turning = time;
    if (time - turning < (strained ? rests : LATE.lasts)) return;
    strained = !strained;
    if (!strained) rests = Math.min(LATE.most, rests * 2);
    turning = time;
  }

  /** Nothing more can be drawn: the last picture stays if there is one, still. */
  function fail(error: unknown): void {
    console.error(error);
    sleep();
    lifecycle.abort();
    if (button) button.hidden = true;
  }

  // --- The visitor --------------------------------------------------------------------------------------------
  let passed: { x: number; y: number; at: number } | null = null;
  root.addEventListener("pointermove", (event) => {
    if (!scenery || arrival !== "done" || !lively()) return;
    const box = view.getBoundingClientRect(), { place, digits, wake: trail } = scenery, at = performance.now() / 1000;
    const here = { x: (event.clientX - box.left) / place.unit, y: (event.clientY - box.top) / place.unit, at };
    // (After a while the boat is another one, and comes from nowhere.)
    if (passed && at - passed.at < 0.25) {
      const felt = Math.max(FELT.least, Math.min(FELT.most, place.digits.height * place.unit * FELT.share)) / place.unit;
      digits.push(passed, here, felt, at - passed.at, time);
    } else trail.leave();
    trail.pass(here.x, here.y);
    passed = here;
  }, options);
  const gone = () => {
    passed = null;
    scenery?.wake.leave();
  };
  for (const type of ["pointerleave", "pointercancel"] as const) root.addEventListener(type, gone, options);
  // (A finger that touches elsewhere has not sailed there.)
  root.addEventListener("pointerdown", (event) => event.pointerType !== "mouse" && gone(), options);

  button?.addEventListener("click", () => {
    paused = !paused;
    root.toggleAttribute("data-paused", paused);
    if (paused) stop();
    wake();
  }, options);
  /** What was under way ends where it belongs. */
  function stop(): void {
    gone();
    scenery?.wake.clear();
    if (arrival === "done") scenery?.digits.settle();
    dirty = true;
  }
  const syncMotion = () => {
    motion = query.matches;
    if (button) button.hidden = !motion;
    if (!motion) {
      if (scenery) whole();
      else arrival = "done";
      stop();
      turned = 0;
    }
    dirty = true;
    void make();
    wake();
  };
  if (button) button.hidden = !motion;
  query.addEventListener("change", syncMotion, options);

  // --- The page ----------------------------------------------------------------------------------------------
  const theme = new MutationObserver(() => {
    palette = readPalette(root);
    // (What is being made is laid over when it is ready.)
    if (!scenery) return;
    if (arrival !== "done") whole();
    recolour();
    draw();
  });
  // From the start: the page can be waiting for its type, and the visitor for nothing.
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  // About hides the page, and moves while it opens and closes: nothing moves behind it.
  const about = document.querySelector(".about-panel");
  const cover = new MutationObserver(() => {
    covered = about?.getAttribute("aria-hidden") === "false";
    if (covered) sleep();
    else wake();
  });
  covered = about?.getAttribute("aria-hidden") === "false";
  if (about) cover.observe(about, { attributes: true, attributeFilter: ["aria-hidden"] });
  const resize = new ResizeObserver(() => void make());
  const seen = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    if (onScreen) wake();
    else sleep();
  });
  const stopLanguage = onLanguageChange(() => void make());
  document.addEventListener("visibilitychange", () => (document.hidden ? sleep() : wake()), options);
  window.addEventListener("pageshow", () => wake(), options);
  lifecycle.signal.addEventListener("abort", () => {
    making?.abort();
    settled();
    theme.disconnect();
    cover.disconnect();
    resize.disconnect();
    seen.disconnect();
    stopLanguage();
  });

  void Promise.race([document.fonts?.ready, new Promise((done) => setTimeout(done, TYPE))]).then(async () => {
    if (lifecycle.signal.aborted) return;
    seen.observe(root);
    await make();
    if (lifecycle.signal.aborted) return;
    // From here on: another size of the stage or of the words, and the type if it came late.
    resize.observe(stage);
    resize.observe(words);
    void document.fonts?.ready.then(() => void (lifecycle.signal.aborted || make()));
  });

  if (import.meta.env.MODE === "test") {
    root.adriftProbe = {
      state: () => ({
        strained, arrival, ticking, motion, paused, time, place: scenery!.place, digits: scenery!.digits.reach, astray: scenery!.digits.busy,
        light: light()?.angle ?? null, frames: stats.frames, scriptMs: stats.frames ? stats.total / stats.frames : 0, slices: stats.slices,
      }),
      hold(seconds) {
        held = seconds;
        dirty = true;
        wake();
      },
      shine(digit) {
        const { tower, horizon, digits } = scenery!.place, span = digit === null ? null : scenery!.digits.span(digit);
        shone = span ? Math.atan2((digits.foot - horizon) * 2, (span.left + span.right) / 2 - tower.x) : -Math.PI / 2;
        dirty = true;
        wake();
      },
    };
  }

  return {
    root,
    destroy() {
      sleep();
      lifecycle.abort();
      composition = null;
      dropBackdrop();
      scenery?.digits.destroy();
      if (scenery) for (const picture of [scenery.art.sky, scenery.veil.canvas, ...scenery.art.sea.flat()]) picture.width = 0;
      scenery = null;
      shown = false;
      view.width = view.height = 1;
      if (button) button.hidden = true;
      for (const name of ["data-adrift-live", "data-paused"]) root.removeAttribute(name);
      if (import.meta.env.MODE === "test") delete root.adriftProbe;
    },
  };
}

/** Where a block's own text or box ends: a heading is as wide as the page, its words are not. */
function textBox(element: Element): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(element);
  const text = range.getBoundingClientRect(), box = element.getBoundingClientRect();
  return element.matches("a") ? box : new DOMRect(text.left, box.top, text.width, box.height);
}
