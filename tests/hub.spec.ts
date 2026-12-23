import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PROJECTS } from "../src/data/projects";
import { MANIFESTS } from "../src/contents/manifest/registry";
import { it as itMessages, en as enMessages } from "../src/i18n/pages/manifest";
import { devicePixelsPerUnit, groundToScreen, screenToGround, fitCamera, clientToWorld, worldToClient, type Camera, type Point } from "../src/scripts/hub/harbour/iso";
import { CONE_POINTS, CONE_STEPS, SHADE_STEPS, coneOutline, exitOf, inPool, seaPoint, seaPolar, stepReach, type Beam, type SpotBeam } from "../src/scripts/hub/harbour/lights";
import { Spot, TAP_HOLD } from "../src/scripts/hub/harbour/aim";
import { FOCUS, FRAMING, HORIZON, ISLAND_BOX, LIGHTHOUSE, LIGHTHOUSE_BEAM, LOTS, MIN_ROWS, MOON, MOORINGS, OBSERVATORY_POOL, SKY_SHARE, STARS, WORLD, frontCorner, groundOf, lotCentre, slotIds, terrainAt } from "../src/scripts/hub/harbour/world";
import { ZONE, paintWorld, type WorldPicture } from "../src/scripts/hub/harbour/art/paint-world";
import { CLEAR, INK, PAPER, SHADED } from "../src/scripts/hub/harbour/art/raster";
import { parseColour } from "../src/scripts/hub/harbour/layers";
import type { HarbourProbe } from "../src/scripts/hub/harbour/scene";
import { placeName, type FixtureEntry } from "../src/scripts/hub/harbour/marks";
import { drain } from "../src/scripts/hub/harbour/layers";
import { STRENGTHS, houseLightSteps, type HouseLight } from "../src/scripts/hub/harbour/art/houselight";
import { LIGHTHOUSE_BOX } from "../src/scripts/hub/harbour/art/lighthouse";

// The home harbour (HarbourHub.astro, scripts/hub/harbour/*): a seaside town at night in isometric pixel
// art on one canvas, its observatory lighting one spot of the sky (the manifestos are stars) and its lighthouse turning on
// its own over the sea, the scene in negative inside its cone; the project links are real links laid over their structures. The scene's probe
// (root.harbourProbe, scene.ts) reports what it is doing in plain numbers.

const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on("pageerror", (error) => messages.push(error.message));
});
test.afterEach(({ page }) => expect(errors.get(page), "No uncaught browser errors").toEqual([]));

// Playwright's Windows WebKit (WinCairo) crashes its WebContent process ~270ms after the hub's
// page-load on a client return to /home whenever the router creates a native view transition (an
// engine bug, see the Task 5c notes). On WebKit the tests run without startViewTransition, so Astro's
// router takes its swap fallback. Production is unchanged, and app.ts already skips every view
// transition; the WebKit projects keep their retries.
test.beforeEach(async ({ page, browserName }) => {
  if (browserName !== "webkit") return;
  await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});

const HARBOUR = "[data-harbour]";
const linkOf = (page: Page, id: string) => page.locator(`a[data-harbour-link][data-id="${id}"]`);
const SIZES = [[1280, 800], [1440, 900], [768, 1024], [390, 844], [320, 568], [844, 390]] as const;

async function open(page: Page, path = "/home", arrived = true) {
  const response = await page.goto(path);
  expect([200, 304]).toContain(response?.status());
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1);
  if (arrived) await expect.poll(async () => (await state(page)).entrance.phase, "the entrance is over").toMatch(/^(done|none)$/);
}

type State = ReturnType<HarbourProbe["state"]>;
const state = (page: Page): Promise<State> => page.locator(HARBOUR).evaluate((root) => (root as HTMLElement).harbourProbe!.state());
const onProbe = <T, A>(page: Page, run: (p: HarbourProbe, arg: A) => T, arg: A): Promise<T> => {
  // The function travels as source: it only uses its arguments.
  return page.locator(HARBOUR).evaluate((root, [source, a]) => (0, eval)(`(${source})`)((root as HTMLElement).harbourProbe, a), [run.toString(), arg] as const) as Promise<T>;
};

/** A point on the page over the sky or the sea, clear of the links. */
async function pointOver(page: Page, zone: "sky" | "sea", fx: number, fy: number) {
  const point = await onProbe(page, (p, [z, x, y]) => p.clientOf(z, x, y), [zone, fx, fy] as ["sky" | "sea", number, number]);
  expect(point, `a ${zone} point in view`).not.toBeNull();
  return point!;
}

/** Drags the view until its left edge is on the world's column `x`. */
async function panTo(page: Page, x: number) {
  // (By the scene's own way: a drag, in steps the stage has room for.)
  const stage = (await page.locator("[data-harbour-stage]").boundingBox())!;
  const y = stage.y + stage.height * 0.9;
  for (let i = 0; i < 12; i++) {
    const { camera, range } = await state(page);
    const way = (Math.max(range.min, Math.min(range.max, Math.round(x))) - camera.x) * camera.unit;
    if (Math.abs(way) < 1) break;
    const step = Math.sign(way) * Math.min(Math.abs(way) + 8, stage.width * 0.6), from = stage.x + stage.width / 2 + step / 2;
    await page.mouse.move(from, y);
    await page.mouse.down();
    await page.mouse.move(from - step, y, { steps: 4 });
    await page.waitForTimeout(120); // at rest: no coast
    await page.mouse.up();
    await page.waitForTimeout(60);
    if (Math.abs(way) <= stage.width * 0.6) break;
  }
  await page.mouse.move(2, 2);
}

/** Waits for the peek of a narrow view to be over (it moves the camera for ~3s after load). */
async function settle(page: Page) {
  await expect.poll(async () => (await state(page)).cameraMoving, { timeout: 8000 }).toBe(false);
}

// --- Pure modules (node) -----------------------------------------------------------------------------

test("iso projection round-trips", () => {
  for (const [a, b, z] of [[0, 0, 0], [774, 58, 4], [-12.5, 300, 36], [858, 2, 6]]) {
    const p = groundToScreen(a, b, z);
    const g = screenToGround(p.x, p.y, z);
    expect(g.a).toBeCloseTo(a, 9);
    expect(g.b).toBeCloseTo(b, 9);
  }
  // A step along +a is one pixel right and half down; along +b one left and half down; z lifts.
  expect(groundToScreen(1, 0)).toEqual({ x: 1, y: 0.5 });
  expect(groundToScreen(0, 1)).toEqual({ x: -1, y: 0.5 });
  expect(groundToScreen(0, 0, 3)).toEqual({ x: 0, y: -3 });
  // Camera: world ↔ page round-trips, and the camera is whole pixels inside the world.
  for (const [w, h, dpr] of [[1280, 608, 1], [390, 652, 3], [320, 508, 2.75], [844, 198, 3], [1920, 888, 1], [2560, 1248, 1]]) {
    const camera = fitCamera({ width: w, height: h }, dpr, WORLD, FRAMING);
    expect(Number.isInteger(camera.x) && Number.isInteger(camera.y)).toBe(true);
    expect(camera.x).toBeGreaterThanOrEqual(0);
    expect(camera.x + camera.cols).toBeLessThanOrEqual(WORLD.width);
    expect(camera.y + camera.rows).toBeLessThanOrEqual(WORLD.height);
    // The view covers the stage.
    expect(camera.cols * camera.unit).toBeGreaterThanOrEqual(w - 1e-6);
    expect(camera.rows * camera.unit).toBeGreaterThanOrEqual(h - 1e-6);
    const origin = { x: 46.5, y: 192 };
    const q = clientToWorld(camera, origin, worldToClient(camera, origin, { x: 600, y: 300 }));
    expect(q.x).toBeCloseTo(600, 9);
    expect(q.y).toBeCloseTo(300, 9);
  }
  // The art unit: whole device pixels, the largest whose view holds the town and its stars across (about
  // one CSS px on a desktop: half the old unit); a stage too short for MIN_ROWS goes finer.
  const desk = { width: 1188, height: 608 };
  expect(devicePixelsPerUnit(desk, 1, WORLD, FOCUS, MIN_ROWS)).toBe(1);
  expect(devicePixelsPerUnit(desk, 2, WORLD, FOCUS, MIN_ROWS)).toBe(2);
  expect(devicePixelsPerUnit({ width: 1808, height: 888 }, 1, WORLD, FOCUS, MIN_ROWS)).toBe(1);
  // On a retina screen the unit may be a fraction of a CSS px (3 device px at DPR 2: 1.5 CSS px).
  expect(devicePixelsPerUnit({ width: 1808, height: 888 }, 2, WORLD, FOCUS, MIN_ROWS)).toBe(3);
  // A phone: a portrait stage taller than the world at one device pixel takes two, so the world covers it.
  expect(devicePixelsPerUnit({ width: 358, height: 652 }, 3, WORLD, FOCUS, MIN_ROWS)).toBe(2);
  // A landscape phone's short stage: one device pixel, so the stars and the town still fit.
  expect(devicePixelsPerUnit({ width: 812, height: 198 }, 3, WORLD, FOCUS, MIN_ROWS)).toBe(1);
  // The horizon sits at the sky share of a view tall enough; a short one keeps the stars (the focus top).
  const tall = fitCamera(desk, 1, WORLD, FRAMING);
  expect(HORIZON - tall.y).toBe(Math.round(608 * SKY_SHARE));
  expect(fitCamera({ width: 812, height: 198 }, 3, WORLD, FRAMING).y).toBeLessThanOrEqual(FOCUS.y);
});

test("world lots and stars are unique and inside the world", () => {
  const ids = slotIds();
  expect(new Set(ids).size, "slot ids are unique").toBe(ids.length);
  for (const star of STARS) {
    expect(star.x, star.id).toBeGreaterThan(0);
    expect(star.x, star.id).toBeLessThan(WORLD.width);
    expect(star.y, `${star.id} is in the sky`).toBeGreaterThan(0);
    expect(star.y, `${star.id} is in the sky`).toBeLessThan(HORIZON - 8);
    for (const other of STARS) if (other !== star) expect(Math.hypot(star.x - other.x, star.y - other.y), `${star.id} / ${other.id}`).toBeGreaterThan(30);
  }
  for (const lot of LOTS) {
    // Every corner of the footprint stands on land.
    const f = frontCorner(lot);
    for (const [x, y] of [[lot.x, lot.y + 1], [f.x, f.y - 1], [lot.x + lot.a - 1, lot.y + lot.a / 2], [lot.x - lot.b + 1, lot.y + lot.b / 2]]) {
      expect(terrainAt(Math.round(x), Math.round(y)).z, `${lot.id} at ${x},${y}`).toBeGreaterThanOrEqual(0);
    }
    for (const other of LOTS) {
      if (other === lot) continue;
      // Footprints never overlap (ground rectangles).
      const g = screenToGround(lot.x, lot.y), h = screenToGround(other.x, other.y);
      const apart = g.a + lot.a <= h.a || h.a + other.a <= g.a || g.b + lot.b <= h.b || h.b + other.b <= g.b;
      expect(apart, `${lot.id} / ${other.id}`).toBe(true);
    }
  }
  for (const m of MOORINGS) expect(terrainAt(Math.round(m.x), Math.round(m.y)).z, `${m.id} floats`).toBeLessThan(0);
});

test("the pool of light lights only what it reaches", () => {
  const spot: SpotBeam = { origin: { x: 0, y: 200 }, target: { x: 0, y: 0 }, radius: 30 };
  expect(inPool(spot, { x: 0, y: 0 })).toBe(true);
  expect(inPool(spot, { x: 20, y: 20 })).toBe(true);
  expect(inPool(spot, { x: 0, y: 32 })).toBe(false);
  expect(inPool(spot, { x: 0, y: 32 }, 3), "a star's own radius counts").toBe(true);
  // On the beam's way, but short of the pool; and past it: not lit.
  expect(inPool(spot, { x: 0, y: 100 }, 3)).toBe(false);
  expect(inPool(spot, { x: 0, y: -40 }, 3)).toBe(false);
});

test("a ray's way out of a box", () => {
  const box = { x: 0, y: 0, width: 100, height: 50 };
  expect(exitOf(box, 10, 10, 1, 0)).toBe(90);
  expect(exitOf(box, 10, 10, 0, -2)).toBe(5);
  expect(exitOf(box, -50, 25, 1, 0), "from outside: the far edge").toBe(150);
  expect(exitOf(box, -50, 25, -1, 0)).toBe(Infinity);
  expect(exitOf(box, -50, 60, 1, 0)).toBe(Infinity);
});

test("the observatory's spot: a pointer, a focus, and its rest on the manifestos' stars", () => {
  const a = { x: 0, y: 0 }, b = { x: 300, y: 0 };
  const make = () => new Spot({ rate: 7, maxSpeed: 1600, dwell: 2 }, [a, b]);
  const at = (s: Spot) => ({ x: Math.round(s.x), y: Math.round(s.y) });
  /** Runs it for a while, 60 steps a second; returns the time after. */
  const run = (s: Spot, from: number, seconds: number, own: "move" | "freeze" | "rest" = "move") => {
    let t = from;
    for (; t < from + seconds; t += 1 / 60) s.step(1 / 60, t, true, own);
    return t;
  };
  const spot = make();
  let now = run(spot, 0, 1.5);
  expect(at(spot), "it rests on the first star").toEqual(a);
  now = run(spot, now, 4);
  expect(at(spot), "and after a while glides to the next").not.toEqual(a);
  spot.point({ x: 200, y: 90 });
  spot.step(1 / 60, now, true, "move");
  expect(spot.moving).toBe(true);
  now = run(spot, now, 2);
  expect(at(spot), "a pointer's target, near or far").toEqual({ x: 200, y: 90 });
  now = run(spot, now, 60);
  expect([at(spot), spot.mode], "a still pointer holds it for as long as it stays").toEqual([{ x: 200, y: 90 }, "pointer"]);
  spot.leave();
  expect(spot.mode, "and once it leaves the sky, no longer").toBe("auto");
  now = run(spot, now, 1.5);
  expect(at(spot), "back to the nearest star").toEqual(b);
  // A tap leaves no pointer behind: it holds for its time, whatever leaves meanwhile.
  spot.point({ x: 260, y: 120 }, now + TAP_HOLD);
  spot.leave();
  now = run(spot, now, TAP_HOLD - 0.5);
  expect([at(spot), spot.timed]).toEqual([{ x: 260, y: 120 }, true]);
  now = run(spot, now, 2.3);
  expect([at(spot), spot.held]).toEqual([b, false]);
  // A focus wins over the pointer; without motion a target is reached at once and it rests on the first star.
  spot.focus(a);
  spot.point(b);
  spot.leave();
  spot.step(1 / 60, now, false, "rest");
  expect(at(spot)).toEqual(a);
  spot.release();
  spot.step(1 / 60, now, false, "rest");
  expect([at(spot), spot.held]).toEqual([a, false]);
  // Only the stars in view.
  spot.rests([b]);
  spot.step(1 / 60, now + 6, false, "rest");
  expect(at(spot)).toEqual(b);
});

const LAMP_FOOT = groundOf(LIGHTHOUSE.x, LIGHTHOUSE.y);
const beamAt = (angle: number, shade?: Float32Array): Beam => ({ origin: { x: LAMP_FOOT.a, y: LAMP_FOOT.b }, angle, spread: LIGHTHOUSE_BEAM.spread, length: LIGHTHOUSE_BEAM.reach, height: LIGHTHOUSE.y - picture().lighthouseLamp.y, shade });
/** A point of the beam, coming down from the lamp to the sea. */
const beamPoint = (beam: Beam, angle: number, length: number) => {
  const p = { x: 0, y: 0 };
  seaPoint(p, beam.origin, angle, length, beam.height, stepReach(beam.origin, 0, beam.angle, beam.length));
  return p;
};
/** Straight at the viewer, straight to the horizon (ground angles). */
const TO_VIEWER = Math.PI / 4, TO_HORIZON = (-3 * Math.PI) / 4;

test("the sea plane: iso at the lighthouse's foot, drawn together towards the horizon", () => {
  const origin = beamAt(0).origin;
  const at = (angle: number, length: number) => {
    const p = { x: 0, y: 0 };
    seaPoint(p, origin, angle, length);
    return p;
  };
  // At the foot a small step is the town's own 2:1 step, along each axis: no kink between the two.
  for (const angle of [0, Math.PI / 2, 1, -2]) {
    const step = at(angle, 0.5), iso = groundToScreen(Math.cos(angle) * 0.5, Math.sin(angle) * 0.5);
    expect(step.x - LIGHTHOUSE.x).toBeCloseTo(iso.x, 2);
    expect(step.y - LIGHTHOUSE.y).toBeCloseTo(iso.y, 2);
  }
  // Away from the viewer it climbs ever slower and never reaches the horizon.
  let last = LIGHTHOUSE.y, climb = Infinity;
  for (let d = 200; d <= 6000; d += 200) {
    const { y } = at(TO_HORIZON, d);
    expect(y).toBeGreaterThan(HORIZON);
    expect(last - y).toBeLessThan(climb);
    climb = last - y;
    last = y;
  }
  // And back.
  const polar = { angle: 0, length: 0 };
  for (const [angle, length] of [[0.3, 200], [2.4, 700], [-2, 1500]]) {
    const p = at(angle, length);
    seaPolar(polar, origin, p.x, p.y);
    expect(polar.angle).toBeCloseTo(angle, 6);
    expect(polar.length).toBeCloseTo(length, 5);
  }
});

test("the beam: narrower towards the horizon than towards the viewer, thinner with distance, never in the sky", () => {
  CONE_STEPS.forEach((step, k) => {
    if (k === 0) return;
    expect(step.keep, "denser inwards").toBeGreaterThan(CONE_STEPS[k - 1].keep);
    expect(step.reach, "and shorter").toBeLessThan(CONE_STEPS[k - 1].reach);
    expect(step.spread).toBeLessThanOrEqual(CONE_STEPS[k - 1].spread);
  });
  expect(CONE_STEPS[0].keep, "all but gone at its end").toBeLessThanOrEqual(1 / 16);
  expect(CONE_STEPS[CORE].keep).toBe(1);
  /** The step a point at a world distance and an angle off the beam's middle is in (−1: out). */
  const stepAt = (angle: number, off: number, length: number) => {
    const p = beamPoint(beamAt(angle), angle + off, length);
    return coneStepAt(beamAt(angle), p.x, p.y);
  };
  /** How wide the beam is on screen at a world distance. */
  const width = (angle: number, length: number) => {
    let off = 0;
    while (stepAt(angle, off + 0.0005, length) >= 0) off += 0.0005;
    const a = beamPoint(beamAt(angle), angle - off, length), b = beamPoint(beamAt(angle), angle + off, length);
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  for (const length of [100, 200, 300]) {
    expect(width(TO_HORIZON, length), `at ${length}`).toBeLessThan(width(TO_VIEWER, length) * 0.75);
  }
  // Past its opening it only draws in as it goes to the horizon.
  for (const angle of [TO_HORIZON, -2, -2.7]) {
    const widths = [300, 600, 900, 1300, 1800, 2400, 2900].map((d) => width(angle, d));
    for (let i = 1; i < widths.length; i++) expect(widths[i], `at ${angle}, ${i}`).toBeLessThan(widths[i - 1]);
    expect(widths.at(-1)!).toBeLessThan(widths[0] * 0.25);
  }
  // The strength falls with the distance in every direction.
  for (const angle of [0, 1.9, -2.2]) {
    const steps = [100, 400, 800, 1400, 2400, 3400].map((d) => stepAt(angle, 0, Math.min(d, angle === 0 ? 460 : d)));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeLessThanOrEqual(steps[i - 1]);
  }
  expect(stepAt(TO_HORIZON, 0, 200)).toBe(CORE);
  for (const angle of [TO_HORIZON, -2.2]) expect(stepAt(angle, 0, stepReach(beamAt(0).origin, 0, angle, LIGHTHOUSE_BEAM.reach) * 1.02), "past its end").toBe(-1);
  const out = new Float64Array(CONE_POINTS * 2);
  for (let angle = -3.1; angle < 3.1; angle += 0.1) {
    const n = coneOutline(out, beamAt(angle), 0);
    expect(n).toBeLessThan(CONE_POINTS);
    // It starts at the lamp, not at the tower's foot.
    expect(Math.abs(out[0] - LIGHTHOUSE.x)).toBeLessThan(1);
    expect(out[1]).toBeCloseTo(picture().lighthouseLamp.y, 6);
    for (let i = 0; i < out.length; i += 2) expect(out[i + 1], `angle ${angle}`).toBeGreaterThan(HORIZON);
  }
});

/** The beam's length on screen at each whole degree from the left side to the horizon (135 to 225), and on to the right side. */
function lengths(step: number, shade?: Float32Array): number[] {
  const out = new Float64Array(CONE_POINTS * 2);
  return Array.from({ length: 181 }, (_, i) => {
    const n = coneOutline(out, beamAt(((135 + i) * Math.PI) / 180, shade), step);
    let far = 0;
    for (let p = 1; p < n; p++) far = Math.max(far, Math.hypot(out[p * 2] - out[0], out[p * 2 + 1] - out[1]));
    return far;
  });
}

test("from the side to the horizon the beam's size changes at an even pace", () => {
  for (let step = 0; step <= CORE; step++) {
    const all = lengths(step), rate = (i: number) => Math.abs(Math.log(all[i] / all[i - 1]));
    // (One reach all round lost 45% in one degree near the side, and four fifths in thirty.)
    for (let i = 1; i < all.length; i++) expect(rate(i), `step ${step}, ${135 + i} degrees`).toBeLessThan(0.03);
    for (let i = 1; i <= 90; i++) expect(all[i], `step ${step}: ever shorter to the horizon`).toBeLessThan(all[i - 1]);
    // The same on the right.
    for (let i = 0; i <= 90; i++) expect(all[180 - i]).toBeCloseTo(all[i], 0);
  }
  // Behind the island too: where its shadow begins the beam draws back, and is not cut off in a few degrees.
  for (const step of [0, 1, 2, 3, 4]) {
    const all = lengths(step, picture().beamReach);
    for (let i = 5; i <= 60; i++) expect(all[i] / all[i - 5], `step ${step}, ${135 + i} degrees`).toBeGreaterThan(0.72);
  }
});

test("the island stands in the lamp's light", () => {
  const world = picture();
  const [island] = world.pieces;
  const flag = (x: number, y: number) => island.pixels[(y - island.y) * island.width + (x - island.x)];
  // The picture itself has no marks; the pieces are the same picture.
  expect(world.land.pixels.some((c) => c >= SHADED)).toBe(false);
  let marked = 0, painted = 0;
  for (let i = 0; i < island.pixels.length; i++) if (island.pixels[i]) { painted++; if (island.pixels[i] >= SHADED) marked++; }
  expect(marked / painted, "part of it in the dark, part in the light").toBeGreaterThan(0.2);
  expect(marked / painted).toBeLessThan(0.8);
  // A house's wall away from the lamp stays dark; the one towards it takes the light (the front row's two ends, where the next
  // house does not hide them).
  const share = (points: Point[]) => points.filter((p) => flag(p.x, p.y) >= SHADED).length / points.length;
  const wall = (id: string, dir: 1 | -1) => {
    const front = frontCorner(LOTS.find((l) => l.id === id)!), z = terrainAt(front.x, front.y - 2).z;
    return Array.from({ length: 48 }, (_, i) => ({ x: Math.round(front.x + dir * (2 + (i % 8))), y: Math.round(front.y - z - 6 - (2 + (i % 8)) / 2 - Math.floor(i / 8)) }));
  };
  expect(share(wall("porto-6", -1)), "facing away").toBeGreaterThan(0.9);
  expect(share(wall("porto-1", 1)), "facing the lamp").toBeLessThan(0.1);
  // Behind the island's hill the beam goes no further; over the open sea, and past the quay, it does.
  const row = (step: number, k: number) => world.beamReach[step * SHADE_STEPS + ((k + SHADE_STEPS) % SHADE_STEPS)];
  const dir = (angle: number) => Math.round((angle / (Math.PI * 2)) * SHADE_STEPS);
  for (const angle of [3, -3.1]) expect(row(CORE, dir(angle)), `behind the hill at ${angle}`).toBeLessThan(1100);
  for (const angle of [-2.3, -1.5, 0, 1, 1.9, 2.2, 2.3, 2.4, 2.5]) expect(row(CORE, dir(angle)), `the open sea at ${angle}`).toBe(Infinity);
  // The shadow has no line for an edge: each fainter step goes further into it, one after the other.
  const starts = CONE_STEPS.map((_, s) => {
    let k = dir(2);
    while (row(s, k) === Infinity) k++;
    return k;
  });
  for (let s = 1; s < starts.length; s++) expect(starts[s], `step ${s}`).toBeLessThan(starts[s - 1]);
  expect(starts[0] - starts[CORE]).toBeGreaterThan(15);
});

test("theme colours are read without a canvas", () => {
  // The forms a browser serialises a computed colour in: rgb() (any separators, an alpha of 1) and, for a
  // color-mix() in srgb (--harbour-warm), Chromium's color(srgb …). Anything else: null, and a canvas.
  expect(parseColour("rgb(23, 23, 23)")).toEqual([23, 23, 23]);
  expect(parseColour("rgb(242 239 231 / 1)")).toEqual([242, 239, 231]);
  expect(parseColour("rgba(10, 20, 30, 1)")).toEqual([10, 20, 30]);
  expect(parseColour("color(srgb 0.922196 0.819529 0.65702)")).toEqual([235, 209, 168]);
  expect(parseColour("color(srgb 1 0.5 0 / 1)")).toEqual([255, 128, 0]);
  expect(parseColour("rgba(10, 20, 30, 0.5)")).toBeNull();
  expect(parseColour("color(srgb 1 0.5 0 / 0.4)")).toBeNull();
  expect(parseColour("oklch(0.5 0.1 20)")).toBeNull();
  expect(parseColour("color(display-p3 1 0 0)")).toBeNull();
});

// The light of a project's house (houselight.ts).
const COURSE = PROJECTS.find((p) => p.kind === "project")!;
const lotNamed = (id: string) => LOTS.find((l) => l.id === id)!;
const lightOf = (id: string): HouseLight => drain(houseLightSteps(picture(), lotNamed(id)));

test("a house's light: brightest in its openings, over what is behind it, never over what stands before it", () => {
  const { town, land, openings } = picture();
  for (const id of [COURSE.slot, "borgo-3", "chiesa", "porto-1"]) {
    const { box, from } = lightOf(id), front = frontCorner(lotNamed(id));
    let behind = 0, before = 0;
    for (let k = 0; k < from.length; k++) {
      if (!from[k] || from[k] > STRENGTHS * 2) continue;
      const x = box.x + (k % box.width), y = box.y + Math.floor(k / box.width);
      const depth = town.depth[(y - town.y) * town.width + x - town.x] / 4;
      if (depth <= front.y + 0.25) behind++;
      else {
        before++;
        // In front of the house only the ground itself is lit: what is drawn there is no higher than the ground.
        expect(terrainAt(x, Math.floor(depth)).z, `${id} at ${x},${y}`).toBe(Math.floor(depth) - y);
      }
    }
    expect(behind, id).toBeGreaterThan(100);
    expect(before, id).toBeLessThan(behind);
    // Its panes, and a belfry's arches, are lit as soon as there is any light.
    const lit = [...picture().windows.filter((w) => w.owner === id), ...openings.filter((o) => o.owner === id)].flatMap((o) => o.pixels);
    expect(lit.length, id).toBeGreaterThan(0);
    for (let k = 0; k < lit.length; k += 2) expect(from[(lit[k + 1] - box.y) * box.width + lit[k] - box.x]).toBe(1);
  }
  // The picture itself knows nothing of it: a belfry is paper and ink, dark.
  expect(openings.find((o) => o.owner === COURSE.slot)!.pixels.length).toBeGreaterThan(200);
  for (const { pixels } of openings) for (let k = 0; k < pixels.length; k += 2) expect(land.pixels[(pixels[k + 1] - land.y) * land.width + pixels[k] - land.x]).toBe(PAPER);
});

test("a house's name: over its house, whole, clear of the rest, and gone with it", () => {
  const stage = { width: 400, height: 300 }, label = { width: 150, height: 26 };
  const house = (x: number, y = 120) => ({ x: x - 20, y, width: 40, height: 60 });
  const middleOf = (p: Point) => p.x + label.width / 2;
  expect(placeName(house(200), label, stage, [])).toEqual({ x: 125, y: 120 - 6 - 26 });
  // Near an edge it stays whole, over its house.
  for (const x of [20, 60, 340, 380]) {
    const p = placeName(house(x), label, stage, [])!;
    expect(p.x).toBeGreaterThanOrEqual(6);
    expect(p.x + label.width).toBeLessThanOrEqual(394);
    expect(x > p.x && x < p.x + label.width, `over the house at ${x}`).toBe(true);
  }
  for (const x of [-30, 4, 397, 430]) expect(placeName(house(x), label, stage, []), `the house at ${x} is leaving`).toBeNull();
  // Pushed aside as little as it takes; then beside the house, then under it.
  const at = (x: number, y: number, width: number, height = 30) => ({ x, y, width, height });
  expect(middleOf(placeName(house(200), label, stage, [at(230, 80, 60)])!)).toBeCloseTo(230 - 6 - 75);
  expect(placeName(house(200), label, stage, [at(150, 80, 100)])).toEqual({ x: 226, y: 131 });
  expect(placeName(house(200), label, stage, [at(0, 80, 400, 70)])).toEqual({ x: 125, y: 186 });
  expect(placeName(house(200), label, stage, [at(0, 0, 400, 300)]), "no room: none").toBeNull();
  // What it would rather leave free, it covers when it must.
  expect(placeName(house(200), label, stage, [at(0, 150, 400, 150)], [at(0, 80, 400)])).toEqual({ x: 125, y: 88 });
});

test("registry slots exist in the world", () => {
  const slots = new Set(slotIds());
  const ids = PROJECTS.map((p) => p.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(new Set(PROJECTS.map((p) => p.slot)).size, "one entry per slot").toBe(PROJECTS.length);
  for (const entry of PROJECTS) {
    expect(slots.has(entry.slot), `${entry.id} → ${entry.slot}`).toBe(true);
    const pool = entry.kind === "manifest" ? STARS.map((s) => s.id) : entry.kind === "project" ? LOTS.map((l) => l.id) : MOORINGS.map((m) => m.id);
    expect(pool, `${entry.id} lives in a ${entry.kind} slot`).toContain(entry.slot);
  }
  // Every manifesto is a star, titled from the registry.
  for (const manifest of Object.values(MANIFESTS)) {
    const entry = PROJECTS.find((p) => p.id === manifest.id);
    expect(entry?.kind, manifest.id).toBe("manifest");
    expect(entry?.href).toBe(`/manifest/${manifest.id}`);
    expect(entry?.title).toEqual({ it: manifest.text.it.title, en: manifest.text.en.title });
  }
});

// --- In the browser --------------------------------------------------------------------------------

test("harbour fills the area below the navbar without page scroll", async ({ page, browserName, isMobile }) => {
  test.slow();
  await open(page);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => {
      const box = await page.evaluate(() => {
        const stage = document.querySelector("[data-harbour-stage]")!.getBoundingClientRect();
        const canvas = document.querySelector("[data-harbour-canvas]")!.getBoundingClientRect();
        const nav = document.querySelector(".navbar")!.getBoundingClientRect();
        const frame = document.querySelector(".site-frame")!;
        const style = getComputedStyle(frame);
        const inner = { left: frame.getBoundingClientRect().left + parseFloat(style.paddingLeft), right: frame.getBoundingClientRect().right - parseFloat(style.paddingRight) };
        return { stage, canvas, nav: nav.bottom, inner, scroll: document.documentElement.scrollHeight - innerHeight, bodyScroll: document.scrollingElement!.scrollHeight - innerHeight };
      });
      const near = (a: number, b: number) => Math.abs(a - b) <= 1;
      return {
        top: near(box.stage.top, box.nav),
        bottom: near(box.stage.bottom, height),
        width: near(box.stage.left, box.inner.left) && near(box.stage.right, box.inner.right),
        covered: box.canvas.left <= box.stage.left + 1 && box.canvas.top <= box.stage.top + 1 && box.canvas.right >= box.stage.right - 1 && box.canvas.bottom >= box.stage.bottom - 1,
        noScroll: box.scroll <= 0 && box.bodyScroll <= 0,
      };
    }, `${width}×${height}`).toEqual({ top: true, bottom: true, width: true, covered: true, noScroll: true });
    // A wheel never scrolls the page (mobile WebKit has no wheel).
    if (!(browserName === "webkit" && isMobile)) {
      await page.mouse.move(width / 2, height - 20);
      await page.mouse.wheel(0, 400);
    }
    expect(await page.evaluate(() => scrollY), `${width}×${height}`).toBe(0);
    // The town is in view: its middle is on screen.
    const s = await state(page);
    const middle = { x: FOCUS.x + FOCUS.width / 2, y: FOCUS.y + FOCUS.height / 2 };
    expect(middle.x, `${width}×${height}`).toBeGreaterThan(s.camera.x - 1);
    expect(middle.x).toBeLessThan(s.camera.x + s.camera.cols + 1);
  }
});

/** The island's width in art px (land columns of the island, not the sea's lone rocks). */
function islandSpan(): { x0: number; x1: number } {
  const world = paintWorld();
  let x0 = Infinity, x1 = -Infinity;
  for (let x = ISLAND_BOX.x; x < ISLAND_BOX.x + ISLAND_BOX.width; x++) {
    let land = 0;
    for (let y = ISLAND_BOX.y - 40; y < ISLAND_BOX.y + ISLAND_BOX.height; y++) if (world.zones[y * world.width + x] === ZONE.land) land++;
    if (land > 16) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
    }
  }
  return { x0, x1 };
}

test("the sky takes its share above a coherent horizon, the island and the stars in view", async ({ browser, baseURL }) => {
  test.slow();
  const span = islandSpan();
  for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080]] as const) {
    for (const dpr of [1, 2]) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
      const page = await context.newPage();
      try {
        await open(page, `${baseURL}/home`);
        const s = await state(page);
        const stage = (await page.locator("[data-harbour-stage]").boundingBox())!;
        const at = `${width}×${height} @${dpr}`;
        expect(s.camera.pixel, at).toBe(devicePixelsPerUnit({ width: stage.width, height: stage.height }, dpr, WORLD, FOCUS, MIN_ROWS));
        // The owner's revision: more sky. The horizon sits 35–45% down the stage on a landscape desktop.
        const shown = stage.height / s.camera.unit;
        const sky = (HORIZON - s.camera.y) / shown;
        expect(sky, `${at}: sky share`).toBeGreaterThanOrEqual(0.35);
        expect(sky, `${at}: sky share`).toBeLessThanOrEqual(0.45);
        // The island whole across the stage, and every star in view above it.
        expect(span.x0, `${at}: the island's west end in view`).toBeGreaterThanOrEqual(s.camera.x);
        expect(span.x1, `${at}: the island's east end in view`).toBeLessThanOrEqual(s.camera.x + s.camera.cols);
        // The island-share rule, softened by the revision ("prevale la composizione con più cielo"): the
        // unit stays whole, so where one more would cost the sky (1920×1080 at DPR 1) the island is smaller.
        const share = ((span.x1 - span.x0) * s.camera.unit) / stage.width;
        expect(share, `${at}: island share`).toBeGreaterThan(0.38);
        expect(share, `${at}: island share`).toBeLessThan(0.93);
        for (const star of STARS) expect(star.y - 3, `${at}: ${star.id} in view`).toBeGreaterThanOrEqual(s.camera.y);
        // The horizon is drawn: the row just above it is a line of ink across the stage.
        const ink = await page.locator(HARBOUR).evaluate((root) => {
          const probeEl = document.createElement("i");
          probeEl.style.color = "var(--foreground)";
          root.append(probeEl);
          const c = getComputedStyle(probeEl).color.match(/\d+/g)!.slice(0, 3).join(",");
          probeEl.remove();
          return c;
        });
        const line = await onProbe(page, (p, [y, colour]) => {
          const { camera } = p.state();
          let on = 0, total = 0;
          // Over the open water behind the island (the far coasts rise from the horizon west and east).
          for (let x = Math.max(camera.x, 820); x < Math.min(camera.x + camera.cols, 1690); x += 3) {
            const c = p.colourAt({ x, y });
            if (c === null) continue;
            total++;
            if (c === colour) on++;
          }
          return total > 100 ? on / total : 0;
        }, [HORIZON - 1, ink] as [number, string]);
        expect(line, `${at}: the horizon line`).toBeGreaterThan(0.9);
      } finally {
        await context.close();
      }
    }
  }
});

test("art unit follows DPR", async ({ page }, testInfo) => {
  await open(page);
  const dpr = await page.evaluate(() => devicePixelRatio);
  const measured = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("[data-harbour-canvas]")!;
    const stage = document.querySelector("[data-harbour-stage]")!.getBoundingClientRect();
    const box = canvas.getBoundingClientRect();
    return { backing: [canvas.width, canvas.height], css: [box.width, box.height], left: box.left, stage: [stage.width, stage.height], rendering: getComputedStyle(canvas).imageRendering };
  });
  const s = await state(page);
  const stage = { width: measured.stage[0], height: measured.stage[1] };
  // Whole device pixels per art pixel, chosen from the stage in device pixels: on a desktop at DPR 1 an
  // art pixel is one CSS px (half the old unit), the art really finer, not only scaled.
  expect(s.camera.pixel).toBe(devicePixelsPerUnit(stage, dpr, WORLD, FOCUS, MIN_ROWS));
  expect(s.camera.unit).toBeCloseTo(s.camera.pixel / dpr, 9);
  if (testInfo.project.name.startsWith("desktop")) expect(s.camera.unit).toBe(1);
  else expect(s.camera.unit, "a phone's art pixel is under one CSS px").toBeLessThan(1);
  expect(Number.isInteger(s.camera.pixel)).toBe(true);
  // The canvas holds one pixel per art unit, shown at a whole number of device pixels each, unsmoothed.
  expect(measured.backing).toEqual([s.camera.cols, s.camera.rows]);
  expect(measured.css[0] * dpr).toBeCloseTo(s.camera.cols * s.camera.pixel, 1);
  expect(measured.css[1] * dpr).toBeCloseTo(s.camera.rows * s.camera.pixel, 1);
  expect(Math.abs(measured.left * dpr - Math.round(measured.left * dpr))).toBeLessThan(0.02);
  expect(["pixelated", "crisp-edges", "-webkit-optimize-contrast"]).toContain(measured.rendering);
});

test("the art unit at DPR 1 and 2: one CSS px on a desktop, finer on a sharper screen only by whole device pixels", async ({ browser, baseURL }) => {
  for (const [width, height] of [[1280, 800], [1920, 1080]] as const) {
    const units: Camera[] = [];
    for (const dpr of [1, 2]) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
      const page = await context.newPage();
      try {
        await open(page, `${baseURL}/home`);
        units.push((await state(page)).camera);
      } finally {
        await context.close();
      }
    }
    const [one, two] = units;
    expect(one.pixel, `${width}×${height} @1`).toBe(1);
    expect(one.unit, `${width}×${height} @1: half the old 2 CSS px`).toBe(1);
    expect(two.pixel, `${width}×${height} @2: whole device pixels`).toBeGreaterThanOrEqual(2);
    expect(two.unit, `${width}×${height} @2`).toBeLessThanOrEqual(1.5);
  }
});

test("the lighthouse turns on its own and ignores the pointer", async ({ page }) => {
  test.slow();
  await open(page);
  await settle(page);
  const rate = (Math.PI * 2) / LIGHTHOUSE_BEAM.turn;
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  /** Its turn over a stretch of the scene's time, against a steady full turn every LIGHTHOUSE_BEAM.turn s. */
  const turning = async (ms: number) => {
    const read = () => onProbe(page, (p) => ({ s: p.state(), wall: performance.now() }), null);
    const a = await read();
    await page.waitForTimeout(ms);
    const b = await read();
    return { dt: b.s.time - a.s.time, wall: (b.wall - a.wall) / 1000, turned: wrap(b.s.lighthouse.angle - a.s.lighthouse.angle) };
  };
  await page.mouse.move(2, 2);
  const free = await turning(800);
  expect(free.dt).toBeGreaterThan(0.3);
  expect(free.turned / free.dt, "a steady turn").toBeCloseTo(rate, 2);
  // The scene's clock keeps the wall's pace, so a full turn takes LIGHTHOUSE_BEAM.turn real seconds.
  expect(free.dt / free.wall, "the scene's clock against the wall clock").toBeGreaterThan(0.85);
  expect(free.dt / free.wall).toBeLessThan(1.1);
  // Over the sea the pointer aims nothing: the lighthouse keeps its own turn, the observatory its tour.
  const sea = await pointOver(page, "sea", 0.5, 0.92);
  await page.mouse.move(sea.x, sea.y);
  for (let i = 0; i < 3; i++) {
    await page.mouse.move(sea.x + (i % 2 ? 30 : -30), sea.y - 10 * i);
    const over = await turning(500);
    expect(over.turned / over.dt, "the pointer never steers it").toBeCloseTo(rate, 2);
    expect((await state(page)).observatory.mode).toBe("auto");
  }
  // Over the sky the pointer aims the observatory, and the lighthouse turns on.
  const sky = await pointOver(page, "sky", 0.3, 0.15);
  await page.mouse.move(sky.x, sky.y);
  await expect.poll(async () => (await state(page)).observatory.mode).toBe("pointer");
  const skyWorld = (await onProbe(page, (p, [x, y]) => p.worldAt(x, y), [sky.x, sky.y]))!;
  await expect.poll(async () => inPool((await onProbe(page, (p) => p.beams(), null)).observatory, skyWorld), "the pool reaches the pointer").toBe(true);
  const aside = await turning(500);
  expect(aside.turned / aside.dt).toBeCloseTo(rate, 2);
  // It holds for a still pointer, however long, until the pointer leaves the sky.
  await page.waitForTimeout(4600);
  expect((await state(page)).observatory.mode).toBe("pointer");
  await page.mouse.move(sea.x, sea.y);
  await expect.poll(async () => (await state(page)).observatory.mode).toBe("auto");
  await page.mouse.move(sky.x, sky.y);
  await expect.poll(async () => (await state(page)).observatory.mode).toBe("pointer");
  await page.mouse.move(sky.x, 2);
  await expect.poll(async () => (await state(page)).observatory.mode, "off the scene").toBe("auto");
});

/** The share of a patch's pixels that are the theme's paper, read on the scene's canvas. */
const paperShareAt = (page: Page, points: Point[], paper: string) => onProbe(page, (p, [pts, colour]) => {
  let paperCount = 0, total = 0;
  for (const point of pts) {
    const c = p.colourAt(point);
    if (c === null) continue;
    total++;
    if (c === colour) paperCount++;
  }
  return total === pts.length ? paperCount / total : -1;
}, [points, paper] as [Point[], string]);

/** The theme's paper as the canvas holds it ("r,g,b"). */
const paperColour = (page: Page) => page.locator(HARBOUR).evaluate((root) => {
  const probeEl = document.createElement("i");
  probeEl.style.color = "var(--background)";
  root.append(probeEl);
  const c = getComputedStyle(probeEl).color.match(/\d+/g)!.slice(0, 3).join(",");
  probeEl.remove();
  return c;
});

let painted: WorldPicture | null = null;
const picture = () => (painted ??= paintWorld());

test("the lighthouse rests in its rest pose under reduced motion, and its cone shows the scene in negative", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await settle(page);
  expect((await state(page)).lighthouse.angle, "the rest pose").toBe(LIGHTHOUSE_BEAM.rest);
  await page.waitForTimeout(400);
  expect((await state(page)).lighthouse.angle).toBe(LIGHTHOUSE_BEAM.rest);
  // Sea inside the cone, and out at its sides: swapped tones inside, by its steps' shares, the scene unchanged outside.
  const world = picture();
  const beam = (await onProbe(page, (p) => p.beams(), null)).lighthouse;
  const find = (camera: Camera) => {
    const inside: (Point & { keep: number })[] = [], outside: Point[] = [];
    const part = coneParts(beam);
    for (let y = Math.max(camera.y, HORIZON + 30); y < camera.y + camera.rows - 2; y++) {
      for (let x = camera.x; x < camera.x + camera.cols; x++) {
        if (!openSeaPixel(world, camera, x, y)) continue;
        const at = part(x, y);
        if (at === "out") outside.push({ x, y });
        else if (at !== null && CONE_STEPS[at].keep >= 1 / 4) inside.push({ x, y, keep: CONE_STEPS[at].keep });
      }
    }
    return inside.length > 800 && outside.length > 800 ? { inside: sample(inside, 1200), outside: sample(outside, 1200) } : null;
  };
  // A narrow view starts west of the harbour: dragged east until the lighthouse's water is in view.
  let pair = find((await state(page)).camera);
  const stage = (await page.locator("[data-harbour-stage]").boundingBox())!;
  for (let i = 0; i < 8 && !pair; i++) {
    const y = stage.y + stage.height * 0.85;
    await page.mouse.move(stage.x + stage.width * 0.8, y);
    await page.mouse.down();
    await page.mouse.move(stage.x + stage.width * 0.1, y, { steps: 8 });
    await page.mouse.up();
    await settle(page);
    pair = find((await state(page)).camera);
  }
  expect(pair, "open sea inside and beside the cone, in view").not.toBeNull();
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const paper = await paperColour(page);
    // The open sea is paper with sparse strokes of ink; in negative, ink with sparse strokes of paper.
    await expect.poll(() => paperShareAt(page, pair!.outside, paper), `${theme}: outside the cone`).toBeGreaterThan(0.75);
    const plain = await paperShareAt(page, pair!.outside, paper), keep = pair!.inside.reduce((sum, p) => sum + p.keep, 0) / pair!.inside.length;
    expect(keep).toBeGreaterThan(0.25);
    await expect.poll(async () => Math.abs((await negativeShare(page, pair!.inside, paper, plain)) - keep), `${theme}: inside the cone`).toBeLessThan(0.1);
  }
});

/** The cone's last step: all negative. */
const CORE = CONE_STEPS.length - 1;

/** Whether an outline holds a point (even-odd). */
function inside(o: Float64Array, x: number, y: number): boolean {
  let within = false;
  for (let i = 0, j = o.length - 2; i < o.length; j = i, i += 2) {
    if (o[i + 1] > y !== o[j + 1] > y && x < ((o[j] - o[i]) * (y - o[i + 1])) / (o[j + 1] - o[i + 1]) + o[i]) within = !within;
  }
  return within;
}

/** The innermost step of the cone a world point is in (−1: none). */
function coneStepAt(beam: Beam, x: number, y: number): number {
  const out = new Float64Array(CONE_POINTS * 2);
  for (let k = CONE_STEPS.length - 1; k >= 0; k--) {
    coneOutline(out, beam, k);
    if (inside(out, x, y)) return k;
  }
  return -1;
}

/**
 * Which part of the cone a world pixel lies in, whole: "out", a ring (its step), the
 * core, or null on a border. `shade`: where the island's shadow cuts it.
 */
function coneParts(beam: Beam, shade: Float32Array | undefined = picture().beamReach): (x: number, y: number) => "out" | number | null {
  const outlines = CONE_STEPS.map((_, k) => {
    const out = new Float64Array(CONE_POINTS * 2);
    coneOutline(out, { ...beam, shade }, k); // (the page's own copy may not travel)
    return out;
  });
  const step = (x: number, y: number) => {
    let k = -1;
    while (k + 1 < outlines.length && inside(outlines[k + 1], x, y)) k++;
    return k;
  };
  return (x, y) => {
    const k = step(x + 0.5, y + 0.5);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (step(x + dx, y + dy) !== k) return null;
    return k < 0 ? "out" : k;
  };
}

/** A pixel of open sea: nothing of the land's picture (its foam, the rocks), no boat, away from the moon's path. */
function openSeaPixel(world: WorldPicture, camera: Camera, x: number, y: number): boolean {
  if (Math.abs(x - MOON.x) < 40 || x < camera.x || y < camera.y || x >= camera.x + camera.cols || y >= camera.y + camera.rows - 2) return false;
  if (y < HORIZON + 30 || world.zones[y * world.width + x] !== ZONE.sea) return false;
  const land = world.land;
  if (x >= land.x && y >= land.y && x < land.x + land.width && y < land.y + land.height && land.pixels[(y - land.y) * land.width + (x - land.x)] !== CLEAR) return false;
  return !world.boats.some((boat) => [...boat.frames, boat.front].some((f) => x >= f.x - 2 && y >= f.y - 2 && x < f.x + f.width + 2 && y < f.y + f.height + 2));
}

/** At most `most` items of a list, picked by a seeded shuffle (no stride that could beat with the dither). */
function sample<T>(list: T[], most: number): T[] {
  const copy = [...list];
  let seed = 12345;
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, most);
}

/** The theme's ink as the canvas holds it ("r,g,b"). */
const inkColour = (page: Page) => page.locator(HARBOUR).evaluate((root) => {
  const probeEl = document.createElement("i");
  probeEl.style.color = "var(--foreground)";
  root.append(probeEl);
  const c = getComputedStyle(probeEl).color.match(/\d+/g)!.slice(0, 3).join(",");
  probeEl.remove();
  return c;
});

/** Pauses the scene with the lighthouse at an angle. */
async function pauseLighthouseAt(page: Page, angle: number) {
  if (!(await state(page)).paused) await page.locator("[data-harbour-pause]").click();
  await page.mouse.move(2, 2);
  await drawn(page, angle);
  const a = (await state(page)).lighthouse.angle;
  expect(Math.abs(Math.atan2(Math.sin(a - angle), Math.cos(a - angle)))).toBeLessThan(1e-6);
}

/** Turns the lighthouse to an angle (or leaves it as it is) and waits for a frame drawn after that. */
async function drawn(page: Page, angle: number | null = null) {
  const before = await onProbe(page, (p, a) => {
    const s = p.state();
    p.turnTo(a ?? s.lighthouse.angle);
    return s.frames;
  }, angle);
  await expect.poll(async () => (await state(page)).frames).toBeGreaterThan(before);
}

/** The open sea in view, by the cone's part. */
function seaByPart(world: WorldPicture, camera: Camera, beam: Beam, keep: (x: number, y: number) => boolean = () => true): Map<"out" | number, Point[]> {
  const part = coneParts(beam);
  const found = new Map<"out" | number, Point[]>([["out", []], ...CONE_STEPS.map((_, k) => [k, []] as [number, Point[]])]);
  for (let y = Math.max(camera.y, HORIZON + 30); y < camera.y + camera.rows - 2; y++) {
    for (let x = camera.x; x < camera.x + camera.cols; x++) {
      if (!keep(x, y) || !openSeaPixel(world, camera, x, y)) continue;
      const at = part(x, y);
      if (at !== null) found.get(at)!.push({ x, y });
    }
  }
  return found;
}

/** The share of a set of open-sea pixels that shows in negative, given the paper share of the plain sea. */
async function negativeShare(page: Page, points: Point[], paper: string, plain: number): Promise<number> {
  const share = await paperShareAt(page, sample(points, 1200), paper);
  return (plain - share) / (2 * plain - 1);
}

test.describe(() => {
test.use({ deviceScaleFactor: 1 }); // the framing below depends on the density
test("the cone thins from its core out in the dither's levels", async ({ page }) => {
  test.slow();
  // Wide enough (at this density) for the beam's natural end to lie inside the picture, whatever the project's own size.
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page);
  await settle(page);
  const world = picture();
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    await expect.poll(async () => (await state(page)).recolouring).toBe(false);
    const paper = await paperColour(page);
    // Out to the side and towards the viewer, where it is large: every step is there.
    const seen = new Set<number>();
    for (const angle of [0.2, 1.4]) {
      await pauseLighthouseAt(page, angle);
      const { camera } = await state(page);
      const beam = (await onProbe(page, (p) => p.beams(), null)).lighthouse;
      const found = seaByPart(world, camera, beam);
      const plain = await paperShareAt(page, sample(found.get("out")!, 1200), paper);
      expect(plain, "past the cone, the scene as it is").toBeGreaterThan(0.85);
      for (const [k, step] of CONE_STEPS.entries()) {
        if (found.get(k)!.length < 800) continue;
        seen.add(k);
        expect(Math.abs((await negativeShare(page, found.get(k)!, paper, plain)) - step.keep), `${theme}, ${angle}: step ${k}, ${step.keep} negative`).toBeLessThan(0.12);
      }
    }
    expect(seen.size, "every step seen").toBe(CONE_STEPS.length);
  }
});
});

test("the beam is the world's: the frame crops it, and neither the stage nor a pan changes it", async ({ page }) => {
  test.slow();
  const world = picture();
  /** The negative share by step at an angle, in the view as it is; and near the frame, where the beam crosses it. */
  const measure = async (angle: number) => {
    await pauseLighthouseAt(page, angle);
    const { camera } = await state(page);
    const beam = (await onProbe(page, (p) => p.beams(), null)).lighthouse;
    const paper = await paperColour(page);
    const all = seaByPart(world, camera, beam);
    const plain = await paperShareAt(page, sample(all.get("out")!, 1200), paper);
    const steps = new Map<number, number>();
    for (const [part, points] of all) if (part !== "out" && points.length > 400) steps.set(part, await negativeShare(page, points, paper, plain));
    const right = camera.x + camera.cols, bottom = camera.y + camera.rows;
    const edge = [...seaByPart(world, camera, beam, (x, y) => x >= right - 40 || x < camera.x + 40 || y >= bottom - 24)].flatMap(([part, points]) => (part === "out" ? [] : points));
    return { steps, edge: edge.length > 40 ? await negativeShare(page, edge, paper, plain) : null };
  };
  const seen: Map<number, number>[] = [];
  for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    if (!seen.length) await open(page);
    await settle(page);
    seen.push((await measure(0.2)).steps);
    // Out to the open sea, right and front: still lit where the frame cuts it.
    for (const angle of [-1.1, -0.75, 0.2, 0.9]) {
      const { edge } = await measure(angle);
      expect(edge, `${width}×${height} at ${angle}: at the frame`).not.toBeNull();
      expect(edge!, `${width}×${height} at ${angle}: still lit at the frame`).toBeGreaterThan(0.1);
    }
  }
  // A narrow view, and the same panned: the same steps, as dense.
  await page.setViewportSize({ width: 390, height: 844 });
  await settle(page);
  const before = (await state(page)).camera.x;
  seen.push((await measure(1.75)).steps);
  const stage = (await page.locator("[data-harbour-stage]").boundingBox())!;
  const y = stage.y + stage.height * 0.9;
  await page.mouse.move(stage.x + stage.width * 0.7, y);
  await page.mouse.down();
  await page.mouse.move(stage.x + 20, y, { steps: 8 });
  await page.mouse.up();
  await settle(page);
  expect((await state(page)).camera.x, "panned").toBeGreaterThan(before);
  seen.push((await measure(1.1)).steps);
  // Each step lies at its own world distances (coneOutline knows no view): as dense there in every view.
  for (const [i, steps] of seen.entries()) {
    expect(steps.size, `view ${i}: steps in view`).toBeGreaterThan(3);
    for (const [k, density] of steps) expect(Math.abs(density - CONE_STEPS[k].keep), `view ${i}, step ${k}`).toBeLessThan(0.1);
  }
});

test("no beam in the sky, and none behind the hill when the lamp points at it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await settle(page);
  const world = picture();
  const paper = await paperColour(page);
  const { camera } = await state(page);
  /** Pixels that differ between two angles of the light, everything else standing still. */
  const shot = async (angle: number, points: Point[]) => {
    await pauseLighthouseAt(page, angle);
    return onProbe(page, (p, [pts, c]) => pts.map((q) => (p.colourAt(q) === c ? 1 : 0)), [points, paper] as [Point[], string]);
  };
  const sky: Point[] = [], sea: Point[] = [];
  for (let y = HORIZON - 40; y < HORIZON; y += 2) for (let x = LIGHTHOUSE.x - 500; x < LIGHTHOUSE.x + 200; x += 3) sky.push({ x, y });
  // The sea just over the hill's silhouette, behind it from the lamp.
  for (let x = 1120; x < 1330; x += 2) {
    let top = HORIZON;
    while (top < 700 && world.zones[top * WORLD.width + x] !== 2) top++;
    for (let y = HORIZON + 12; y < top - 6; y += 3) if (openSeaPixel(world, camera, x, y)) sea.push({ x, y });
  }
  expect(sea.length).toBeGreaterThan(100);
  const away = await shot(0.8, [...sky, ...sea]);
  expect(await shot(TO_HORIZON, sky), "to the horizon").toEqual(away.slice(0, sky.length));
  for (const angle of [2.9, 3.05, -3.1]) expect(await shot(angle, [...sky, ...sea]), `at the hill, ${angle}`).toEqual(away);
});

/** How a set of points changes between two angles of the paused lighthouse: 1 where the light has turned it. */
async function litBy(page: Page, points: Point[], away: number): Promise<(angle: number) => Promise<number[]>> {
  const read = async (angle: number) => {
    await pauseLighthouseAt(page, angle);
    return onProbe(page, (p, pts) => pts.map((q) => p.colourAt(q)), points);
  };
  const plain = await read(away);
  expect(plain.every((c) => c !== null), "all in view").toBe(true);
  return async (angle) => (await read(angle)).map((c, i) => (c === plain[i] ? 0 : 1));
}
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

test.describe("the lights' shapes, on the canvas", () => {
  test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  test.beforeEach(async ({ page }) => {
    await open(page);
    await settle(page);
  });
  const lamp = () => ({ x: LIGHTHOUSE.x, y: Math.round(picture().lighthouseLamp.y) });

  test("the beam leaves the lantern, and not the tower's foot", async ({ page }) => {
    const { camera } = await state(page);
    const { x, y } = lamp();
    // Just right of the lantern (past its glow), along the beam as it comes down; and as far from the foot.
    const right = -Math.PI / 4, far = beamPoint(beamAt(right), right, 400), fall = (far.y - y) / (far.x - x);
    const patch = (cy: number, tall: number, slope = 0) => Array.from({ length: 60 * (tall * 2 + 1) }, (_, i) => ({ x: x + 32 + (i % 60), y: Math.round(cy + slope * (32 + (i % 60))) - tall + Math.floor(i / 60) }));
    const lantern = patch(y, 2, fall), foot = patch(LIGHTHOUSE.y, 12).filter((p) => p.y < camera.y + camera.rows);
    const lit = await (await litBy(page, [...lantern, ...foot], TO_HORIZON))(right);
    expect(mean(lit.slice(0, lantern.length)), "at the lantern").toBeGreaterThan(0.4);
    expect(mean(lit.slice(lantern.length)), "at the foot").toBe(0);
  });

  test("towards the horizon the beam only gets narrower", async ({ page }) => {
    const { x, y } = lamp();
    const beam = beamAt(TO_HORIZON);
    // Rows of the sea from 300 ground units out to where it is all but gone, eight at a time.
    const from = Math.round(beamPoint(beam, TO_HORIZON, 300).y), to = Math.round(beamPoint(beam, TO_HORIZON, 2000).y);
    expect(from).toBeLessThan(y);
    const rows = Math.floor((from - to) / 8), half = 90;
    const points = Array.from({ length: rows * 8 * half * 2 }, (_, i) => ({ x: x - half + (i % (half * 2)), y: from - Math.floor(i / (half * 2)) }));
    const lit = await (await litBy(page, points, TO_VIEWER))(TO_HORIZON);
    const widths = Array.from({ length: rows }, (_, k) => {
      const xs = points.flatMap((p, i) => (lit[i] && Math.floor((from - p.y) / 8) === k ? [p.x] : []));
      return xs.length ? Math.max(...xs) - Math.min(...xs) + 1 : 0;
    });
    expect(widths[0]).toBeGreaterThan(16);
    for (let k = 1; k < rows; k++) expect(widths[k], `widths ${widths}`).toBeLessThanOrEqual(widths[k - 1] + 2);
    expect(widths[rows - 1], `widths ${widths}`).toBeLessThan(widths[0] * 0.6);
  });

  test("the observatory's ray is there from the dome on", async ({ page }) => {
    await pauseLighthouseAt(page, TO_VIEWER);
    await linkOf(page, "wetware").focus();
    const star = STARS.find((s) => s.id === "wetware")!, dome = picture().observatoryBeam;
    await expect.poll(async () => {
      const { observatory: o } = await state(page);
      return Math.hypot(o.x - star.x, o.y - star.y);
    }).toBeLessThan(0.1);
    await drawn(page);
    const paper = await paperColour(page);
    /** The ink along the ray's middle, from one share of its way to another. */
    const along = (from: number, to: number) => {
      const points = new Map<string, Point>();
      for (let t = from; t <= to; t += 0.004) for (const off of [-1, 0, 1]) {
        const p = { x: Math.round(dome.x + (star.x - dome.x) * t) + off, y: Math.round(dome.y + (star.y - dome.y) * t) };
        points.set(`${p.x},${p.y}`, p);
      }
      return paperShareAt(page, [...points.values()], paper).then((share) => 1 - share);
    };
    expect(await along(0.05, 0.2), "just above the dome").toBeGreaterThan(0.35);
    expect(await along(0.2, 0.34), "over the sea").toBeGreaterThan(0.3);
  });

  test("turning over the quay and the shore, the beam meets no line on the open sea", async ({ page }) => {
    test.slow();
    const world = picture();
    const { camera } = await state(page);
    const { x, y } = lamp();
    // The open sea west of the island, by its direction from the lamp on the canvas, in strips some 3 px wide.
    const strips = new Map<number, number[]>(), points: Point[] = [];
    for (let py = HORIZON + 60; py < camera.y + camera.rows - 2; py++) for (let px = camera.x; px < 870; px++) {
      if (!openSeaPixel(world, camera, px, py)) continue;
      const strip = Math.floor(Math.atan2(py - y, x - px) / 0.004);
      strips.set(strip, [...(strips.get(strip) ?? []), points.length]);
      points.push({ x: px, y: py });
    }
    const lit = await litBy(page, points, TO_VIEWER);
    const clear = new Float32Array(CONE_STEPS.length * SHADE_STEPS).fill(Infinity);
    /** The most light in a strip, and the direction the light is centred on. */
    const spread = (light: (i: number) => number, every = 1) => {
      let most = 0, sum = 0, moment = 0;
      for (const [strip, members] of strips) {
        if (members.length < 100) continue;
        const density = mean(members.filter((_, i) => i % every === 0).map(light));
        most = Math.max(most, density);
        sum += density;
        moment += density * (strip + 0.5) * 0.004;
      }
      return { most, centre: moment / sum };
    };
    let before = 0;
    for (let angle = 2.2; angle < 2.61; angle += 0.05) {
      const now = await lit(angle), { most, centre } = spread((i) => now[i]);
      // Centred where the same beam is with no island at all: nothing has cut into it from one side. (Not on
      // its axis: in perspective its two halves are not as wide as each other, by up to 0.0115 at 2.35. The
      // canvas is within 0.0005 of this in all four browsers.)
      const part = coneParts(beamAt(angle), clear);
      const whole = spread((i) => {
        const step = part(points[i].x, points[i].y);
        return typeof step === "number" ? CONE_STEPS[step].keep : 0;
      }, 5).centre;
      const at = `at ${angle.toFixed(2)}`;
      expect(most, `${at}: the light is there`).toBeGreaterThan(0.1);
      expect(most, `${at}: no less at once than a step before`).toBeGreaterThan(before * 0.6);
      expect(Math.abs(centre - whole), `${at}: centred where it would be on the open sea`).toBeLessThan(0.002);
      before = most;
    }
  });
});

/** Drags the narrow view as far east as it goes, at a share of the stage's height; leaves the pointer there. */
async function dragEast(page: Page, share: number) {
  const stage = (await page.locator("[data-harbour-stage]").boundingBox())!, y = stage.y + stage.height * share;
  for (let i = 0; i < 3; i++) {
    await page.mouse.move(stage.x + stage.width - 30, y);
    await page.mouse.down();
    await page.mouse.move(stage.x + 60, y, { steps: 8 });
    await page.mouse.up();
  }
  await expect.poll(async () => {
    const s = await state(page);
    return s.range.max - s.camera.x;
  }).toBeLessThanOrEqual(1);
  return { x: stage.x + 60, y };
}

test("under reduced motion a resize moves the observatory's light to a star in view", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await dragEast(page, 0.9);
  await page.mouse.move(2, 2);
  await expect.poll(async () => (await state(page)).lit, "the only star left in view").toEqual(["wetware"]);
  // Narrower: the view opens again on the first star, and the other one is out of it.
  await page.setViewportSize({ width: 280, height: 700 });
  await expect.poll(async () => (await state(page)).lit).toEqual(["ai"]);
  const { observatory, camera } = await state(page);
  expect(observatory.x).toBeGreaterThan(camera.x);
  expect(observatory.x).toBeLessThan(camera.x + camera.cols);
});

test("the observatory's light stays under a pointer at rest when the view moves beneath it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await settle(page);
  const pointer = await dragEast(page, 0.3);
  const off = async () => {
    const { observatory: o } = await state(page), p = (await onProbe(page, (probe, q) => probe.worldAt(q.x, q.y), pointer))!;
    return Math.hypot(o.x - Math.max(p.x, (await state(page)).camera.x + OBSERVATORY_POOL), o.y - p.y);
  };
  await expect.poll(off).toBeLessThan(1.5);
  await page.setViewportSize({ width: 360, height: 844 });
  await expect.poll(off, "after a resize").toBeLessThan(1.5);
});

test("the shadows the lamp throws on the land have soft edges", () => {
  // The share of shadow in patches of 8 × 8 px of open ground: from full light to full shadow, never at once.
  const [island] = picture().pieces, side = 8;
  const share = (col: number, row: number) => {
    let land = 0, dark = 0;
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
      const c = island.pixels[(row * side + j) * island.width + col * side + i];
      if (c) land++;
      if (c > 8) dark++;
    }
    return land === side * side ? dark / land : null;
  };
  // Between the town and the western woods, where no house or wall turns its back to the lamp. Patches either
  // side of a third: an edge drawn by a line goes from all light to all shadow across it.
  let cuts = 0;
  for (let row = 0; row < Math.floor(island.height / side); row++) for (let col = 0; col < Math.floor(island.width / side) - 2; col++) {
    const x = island.x + col * side, y = island.y + row * side;
    if (x < 1040 || x > 1199 || y < 480 || y > 599) continue;
    const a = share(col, row), b = share(col + 2, row);
    if (a !== null && b !== null && share(col + 1, row) !== null && Math.abs(a - b) > 0.8) cuts++;
  }
  expect(cuts, "hard edges").toBeLessThanOrEqual(3);
});

test("panning reveals more of the map, never an empty band", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await settle(page);
  const stage = (await page.locator("[data-harbour-stage]").boundingBox())!;
  const y = stage.y + stage.height * 0.9;
  for (const way of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      await page.mouse.move(stage.x + stage.width * (way > 0 ? 0.9 : 0.1), y);
      await page.mouse.down();
      await page.mouse.move(stage.x + stage.width * (way > 0 ? 0.1 : 0.9), y, { steps: 6 });
      await page.mouse.up();
      await settle(page);
    }
    const { camera, range } = await state(page);
    expect(camera.x, "at the pan's limit").toBe(way > 0 ? range.max : range.min);
    const paper = await paperColour(page);
    // Along both sides, a strip 24 px wide: stars above, waves below, down to the bottom.
    for (const x0 of [camera.x, camera.x + camera.cols - 24]) {
      for (const [from, to] of [[camera.y, HORIZON - 60], [HORIZON, HORIZON + 60], [camera.y + camera.rows - 110, camera.y + camera.rows - 2]]) {
        const points = Array.from({ length: 24 * (to - from) }, (_, i) => ({ x: x0 + (i % 24), y: from + Math.floor(i / 24) }));
        const share = await paperShareAt(page, points, paper);
        expect(share, `x ${x0}, rows ${from}–${to}: something drawn`).toBeLessThan(0.999);
        expect(share).toBeGreaterThanOrEqual(0);
      }
    }
  }
});

test("inside the cone the land is in negative, outside it as it is, in both themes", async ({ page }) => {
  test.slow();
  await open(page);
  await settle(page);
  const world = picture();
  const camera = (await state(page)).camera;
  const { origin } = (await onProbe(page, (p) => p.beams(), null)).lighthouse;
  // Land pixels the frame shows as they are in the picture: paper or ink, no lit pane, clear of the tower
  // and its lamp, the boats, and the observatory's haze above the dome.
  const panes = new Set(world.windows.flatMap((w) => w.pixels.filter((_, i) => i % 2 === 0).map((x, i) => `${x},${w.pixels[i * 2 + 1]}`)));
  // (Nor the light of the projects' houses, which stays warm in the cone.)
  const { box, from, hung } = lightOf(COURSE.slot), dimmed = new Set(hung);
  const inLight = (x: number, y: number) => {
    const k = (y - box.y) * box.width + x - box.x;
    return x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height && (from[k] > 0 || dimmed.has(k));
  };
  const tower = world.lighthouse, lamp = world.lighthouseLamp, land = world.land;
  const plain: { x: number; y: number; colour: number }[] = [], dark: typeof plain = [];
  const [island] = world.pieces;
  for (let y = Math.max(camera.y, Math.ceil(world.observatoryBeam.y) + 2); y < Math.min(camera.y + camera.rows, land.y + land.height); y++) {
    for (let x = Math.max(camera.x, land.x); x < Math.min(camera.x + camera.cols, land.x + land.width); x++) {
      const colour = land.pixels[(y - land.y) * land.width + (x - land.x)];
      if ((colour !== PAPER && colour !== INK) || panes.has(`${x},${y}`) || inLight(x, y)) continue;
      if (x >= tower.x - 4 && x < tower.x + tower.width + 4 && y >= tower.y - 4 && y < tower.y + tower.height + 4) continue;
      if (Math.abs(x - lamp.x) < 30 && Math.abs(y - lamp.y) < 30) continue;
      if (world.boats.some((boat) => [...boat.frames, boat.front].some((f) => x >= f.x - 2 && y >= f.y - 2 && x < f.x + f.width + 2 && y < f.y + f.height + 2))) continue;
      const inIsland = x >= island.x && y >= island.y && x < island.x + island.width && y < island.y + island.height;
      if (inIsland && island.pixels[(y - island.y) * island.width + (x - island.x)] >= SHADED) dark.push({ x, y, colour });
      else plain.push({ x, y, colour });
    }
  }
  // Aim: the direction that puts the most of them in the core (the town, on a desktop).
  const coreOf = (angle: number) => {
    const partAt = coneParts({ ...beamAt(angle), origin });
    return plain.filter((p) => partAt(p.x, p.y) === CORE);
  };
  let best = 0, bestCount = -1;
  for (let a = -Math.PI; a < Math.PI; a += 0.1) {
    const n = coreOf(a).length;
    if (n > bestCount) [best, bestCount] = [a, n];
  }
  expect(bestCount, "land in view the cone can reach").toBeGreaterThan(80);
  await pauseLighthouseAt(page, best);
  const beam = (await onProbe(page, (p) => p.beams(), null)).lighthouse;
  const part = coneParts(beam);
  const inside = sample(plain.filter((p) => part(p.x, p.y) === CORE), 500);
  const outside = sample(plain.filter((p) => part(p.x, p.y) === "out"), 500);
  const behind = sample(dark.filter((p) => typeof part(p.x, p.y) === "number"), 500);
  expect(inside.length).toBeGreaterThan(60);
  expect(behind.length, "in the beam, but out of the lamp's sight").toBeGreaterThan(60);
  expect(outside.length).toBeGreaterThan(60);
  const matching = (points: typeof plain, paper: string, ink: string, negative: boolean) => onProbe(page, (p, [pts, pc, ic, neg]) => {
    let ok = 0;
    for (const q of pts) {
      const want = (q.colour === 1) !== neg ? pc : ic; // PAPER = 1
      if (p.colourAt(q) === want) ok++;
    }
    return ok / pts.length;
  }, [points, paper, ink, negative] as [typeof plain, string, string, boolean]);
  expect(PAPER).toBe(1);
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect.poll(async () => (await state(page)).recolouring).toBe(false);
    const paper = await paperColour(page), ink = await inkColour(page);
    await expect.poll(() => matching(inside, paper, ink, true), `${theme}: the land in the core, swapped`).toBeGreaterThan(0.97);
    expect(await matching(behind, paper, ink, false), `${theme}: what the lamp does not reach, as it is`).toBeGreaterThan(0.97);
    await expect.poll(() => matching(outside, paper, ink, false), `${theme}: the land outside, as it is`).toBeGreaterThan(0.97);
  }
});

test("a theme switch recolours the scene in slices, reading no colour back", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Chromium's computed colours (color(srgb …) for the warm light)");
  await open(page);
  expect((await state(page)).colourReads, "none on the mount").toBe(0);
  for (const theme of ["light", "dark", "light"]) {
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect.poll(async () => (await state(page)).recolouring).toBe(false);
  }
  const s = await state(page);
  expect(s.colourReads, "none on a theme switch").toBe(0);
  expect(s.themeSlice, "the recolouring ran").toBeGreaterThan(0);
  expect(s.themeSlice, "in slices, no long task").toBeLessThan(50);
  // The frame is in the new theme: the empty sky along the top rows is light paper.
  await expect.poll(() => onProbe(page, (p) => {
    const { camera } = p.state();
    let paper = 0, total = 0;
    for (let x = camera.x + 2; x < camera.x + camera.cols - 2; x += 7) {
      const c = p.colourAt({ x, y: camera.y + 3 });
      if (c === null) continue;
      total++;
      if (c === "242,239,231") paper++;
    }
    return total ? paper / total : 0;
  }, null)).toBeGreaterThan(0.7);
});

test("a move to a screen of another density refits the art unit", async ({ page }) => {
  // A real move between screens makes the scene's resolution query stop matching (its "change"); here the
  // ratio is faked and that query told so, which a browser in a test cannot do by itself.
  await page.addInitScript(() => {
    const queries: MediaQueryList[] = [];
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query: string) => {
      const list = real(query);
      if (query.includes("dppx")) queries.push(list);
      return list;
    };
    Reflect.set(window, "__densityQueries", queries);
  });
  await open(page);
  await settle(page);
  const stage = (await page.locator("[data-harbour-stage]").boundingBox())!;
  const size = { width: stage.width, height: stage.height };
  const from = await page.evaluate(() => devicePixelRatio);
  expect((await state(page)).camera.pixel).toBe(devicePixelsPerUnit(size, from, WORLD, FOCUS, MIN_ROWS));
  for (const dpr of [from >= 2 ? 1 : 2, from]) {
    await page.evaluate((ratio) => {
      Object.defineProperty(window, "devicePixelRatio", { configurable: true, get: () => ratio });
      const queries = Reflect.get(window, "__densityQueries") as MediaQueryList[];
      queries[queries.length - 1].dispatchEvent(new Event("change"));
    }, dpr);
    await expect.poll(async () => (await state(page)).camera.pixel, `@${dpr}`).toBe(devicePixelsPerUnit(size, dpr, WORLD, FOCUS, MIN_ROWS));
    expect((await state(page)).camera.unit).toBeCloseTo(devicePixelsPerUnit(size, dpr, WORLD, FOCUS, MIN_ROWS) / dpr, 9);
  }
});

test("each manifesto's star carries a soft halo in its colour, at rest too", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await settle(page);
  const colourOf = (value: string) => page.evaluate((v) => {
    const probeEl = document.createElement("i");
    probeEl.style.color = v;
    document.body.append(probeEl);
    const c = getComputedStyle(probeEl).color.match(/\d+/g)!.slice(0, 3).join(",");
    probeEl.remove();
    return c;
  }, value);
  /** Pixels in an annulus around a star (off its cross), by colour. */
  const halo = (star: Point) => onProbe(page, (p, centre) => {
    const counts: Record<string, number> = {};
    for (let dy = -14; dy <= 14; dy++) {
      for (let dx = -14; dx <= 14; dx++) {
        const r = Math.hypot(dx, dy);
        if (r < 8 || r > 14 || Math.abs(dx) <= 1 || Math.abs(dy) <= 1) continue;
        const c = p.colourAt({ x: centre.x + dx, y: centre.y + dy });
        if (c !== null) counts[c] = (counts[c] ?? 0) + 1;
      }
    }
    return counts;
  }, star);
  const accents = new Set<string>();
  // The light held on the sky away from both stars (by itself it rests on one of them).
  const away = await pointOver(page, "sky", 0.5, 0.05);
  await page.mouse.move(away.x, away.y);
  await expect.poll(async () => (await state(page)).lit).toEqual([]);
  for (const entry of PROJECTS.filter((p) => p.kind === "manifest")) {
    const star = STARS.find((s) => s.id === entry.slot)!;
    const accent = await colourOf(entry.accent!);
    accents.add(accent);
    const before = await halo(star);
    expect(before[accent] ?? 0, `${entry.id}: a halo in ${entry.accent}`).toBeGreaterThan(12);
    // Unlit, and still: the halo stays, the pulse stops.
    expect((await state(page)).lit).not.toContain(entry.id);
    await page.waitForTimeout(500);
    expect(await halo(star), `${entry.id}: no pulse under reduced motion`).toEqual(before);
    // Lit by the beam (a hover aims it), the star lights fully in its colour and its label shows.
    const link = linkOf(page, entry.id);
    await link.hover();
    await expect(link).toHaveAttribute("data-lit", "");
    await expect(link.locator(".label")).toHaveCSS("opacity", "1");
    await expect.poll(async () => (await halo(star))[accent] ?? 0, `${entry.id}: brighter when lit`).toBeGreaterThan(before[accent] ?? 0);
    await page.mouse.move(away.x, away.y);
    await expect.poll(async () => (await state(page)).lit).toEqual([]);
  }
  expect(accents.size, "each manifesto its own colour").toBe(PROJECTS.filter((p) => p.kind === "manifest").length);
});

test("the stars' halos breathe with motion", async ({ page }) => {
  test.slow();
  await open(page);
  await settle(page);
  const entry = PROJECTS.find((p) => p.kind === "manifest")!;
  const star = STARS.find((s) => s.id === entry.slot)!;
  const accent = await page.evaluate((v) => {
    const probeEl = document.createElement("i");
    probeEl.style.color = v;
    document.body.append(probeEl);
    const c = getComputedStyle(probeEl).color.match(/\d+/g)!.slice(0, 3).join(",");
    probeEl.remove();
    return c;
  }, entry.accent!);
  // The observatory held on the sky far from the star (a pointer there), so only the pulse changes it.
  const away = await pointOver(page, "sky", star.x > WORLD.width / 2 ? 0.02 : 0.98, 0.1);
  const halo = () => onProbe(page, (p, [c, colour]) => {
    let n = 0;
    for (let dy = -24; dy <= 24; dy++) for (let dx = -24; dx <= 24; dx++) if (Math.hypot(dx, dy) > 6 && p.colourAt({ x: c.x + dx, y: c.y + dy }) === colour) n++;
    return n;
  }, [{ x: star.x, y: star.y }, accent] as [Point, string]);
  const seen = new Set<number>();
  for (let i = 0; i < 14 && seen.size < 2; i++) {
    await page.mouse.move(away.x + (i % 2), away.y);
    await page.waitForTimeout(400);
    if ((await state(page)).lit.includes(entry.id)) continue;
    seen.add(await halo());
  }
  expect(seen.size, "the halo grows and shrinks").toBeGreaterThan(1);
  expect(Math.min(...seen), "and never goes out").toBeGreaterThan(12);
});

test("the scene paints in short slices and draws a frame in under 4 ms", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "timings on Chromium");
  await open(page);
  await settle(page);
  const s = await state(page);
  expect(s.longestSlice, "no long task while painting").toBeLessThan(50);
  await onProbe(page, (p) => p.resetStats(), null);
  await page.mouse.move(2, 2);
  await page.waitForTimeout(2000);
  const after = await state(page);
  expect(after.frames).toBeGreaterThan(30);
  expect(after.scriptMs.average, "average script per frame").toBeLessThan(4);
});

test("a star in the beam lights and shows its label", async ({ page }) => {
  await open(page);
  await settle(page);
  for (const entry of PROJECTS.filter((p) => p.kind === "manifest")) {
    const link = linkOf(page, entry.id);
    await link.hover();
    await expect(link).toHaveAttribute("data-lit", "");
    await expect(link.locator(".label")).toHaveCSS("opacity", "1");
    await expect(link.locator('[data-locale="it"]')).toHaveText(entry.title.it);
    await expect(link.locator('[data-locale="it"]')).toBeVisible();
    // The star is drawn in its manifesto's colour.
    const star = STARS.find((s) => s.id === entry.slot)!;
    const expected = await page.evaluate((value) => {
      const probeEl = document.createElement("i");
      probeEl.style.color = value;
      document.body.append(probeEl);
      const c = getComputedStyle(probeEl).color.match(/\d+/g)!.slice(0, 3).join(",");
      probeEl.remove();
      return c;
    }, entry.accent!);
    await expect.poll(() => onProbe(page, (p, point) => p.colourAt(point), { x: star.x, y: star.y })).toBe(expected);
  }
});

test("star link opens its manifest", async ({ page }) => {
  await open(page);
  await settle(page);
  // A click: the star flares, the wipe spreads, then the story.
  await linkOf(page, "ai").click();
  await expect(page.locator(HARBOUR)).toHaveAttribute("data-harbour-opening", "ai");
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
  // Enter on a focused link.
  await open(page);
  await linkOf(page, "wetware").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/manifest\/wetware$/);
  await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
});

test("touch: first tap lights, second opens", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.use.hasTouch, "touch devices only");
  await open(page);
  await settle(page);
  const link = linkOf(page, "wetware");
  await link.tap();
  await expect(link).toHaveAttribute("data-armed", "");
  await expect(link).toHaveAttribute("data-lit", "");
  await expect(link.locator(".label")).toHaveCSS("opacity", "1");
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/home$/);
  await link.tap();
  await expect(page).toHaveURL(/\/manifest\/wetware$/);
});

test("narrow viewports pan by drag", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await settle(page);
  const s = await state(page);
  expect(s.range.max, "the view can move").toBeGreaterThan(s.range.min);
  expect(s.camera.x).toBeGreaterThanOrEqual(s.range.min);
  const stage = (await page.locator("[data-harbour-stage]").boundingBox())!;
  const y = stage.y + stage.height * 0.85;
  // A vertical gesture never pans.
  await page.mouse.move(200, y);
  await page.mouse.down();
  await page.mouse.move(204, y - 120, { steps: 6 });
  await page.mouse.up();
  expect((await state(page)).camera.x).toBe(s.camera.x);
  // A sideways drag moves the view with the finger (towards the harbour, east).
  await page.mouse.move(300, y);
  await page.mouse.down();
  await page.mouse.move(100, y, { steps: 10 });
  await page.waitForTimeout(150);
  const during = await state(page);
  await page.mouse.up();
  expect(during.camera.x).toBeGreaterThan(s.camera.x);
  expect(during.camera.x).toBeLessThanOrEqual(s.range.max);
  expect(Math.abs(during.camera.x - s.camera.x - Math.min(s.range.max - s.camera.x, 200 / s.camera.unit))).toBeLessThanOrEqual(2);
  // The drag never followed a link.
  await expect(page).toHaveURL(/\/home$/);
});

test("keyboard focus aims and labels", async ({ page }) => {
  await open(page);
  await page.locator(".contact-control").focus();
  for (const entry of PROJECTS) {
    await page.keyboard.press("Tab");
    const link = linkOf(page, entry.id);
    await expect(link).toBeFocused();
    await expect(link.locator(".label")).toHaveCSS("opacity", "1");
    if (entry.kind === "manifest") {
      await expect.poll(async () => (await state(page)).observatory.mode).toBe("focus");
      await expect(link).toHaveAttribute("data-lit", "");
      // Held there while focused: it arrives and stays.
      await expect.poll(async () => {
        const a = (await state(page)).observatory;
        await page.waitForTimeout(300);
        const b = (await state(page)).observatory;
        return Math.hypot(b.x - a.x, b.y - a.y);
      }).toBeLessThan(1e-6);
      const star = STARS.find((s) => s.id === entry.slot)!;
      expect(await state(page), "on the star").toMatchObject({ observatory: { x: star.x, y: star.y } });
    }
    // In view, on narrow screens too.
    const box = (await link.boundingBox())!;
    const stage = (await page.locator("[data-harbour-stage]").boundingBox())!;
    await expect.poll(async () => {
      const b = (await link.boundingBox())!;
      return b.x >= stage.x - 1 && b.x + b.width <= stage.x + stage.width + 1;
    }).toBe(true);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-harbour-pause]")).toBeFocused();
});

// --- The projects' houses -----------------------------------------------------------------------------

/** The warm pixels on the canvas in a house's light, and how many of its openings' are. */
const warmth = async (page: Page, id: string) => {
  const { box, from } = lightOf(id);
  const warm = await page.locator(HARBOUR).evaluate((root) => {
    const probeEl = document.createElement("i");
    probeEl.style.color = "var(--harbour-warm)";
    root.append(probeEl);
    const c = getComputedStyle(probeEl).color;
    probeEl.remove();
    return c;
  });
  const points = Array.from(from, (f, k) => ({ x: box.x + (k % box.width), y: box.y + Math.floor(k / box.width), open: f === 1 })).filter((_, k) => from[k]);
  return onProbe(page, (p, [pts, colour]) => {
    let all = 0, open = 0, opens = 0;
    for (const q of pts) {
      const on = p.colourAt(q) === colour;
      if (on) all++;
      if (q.open) opens++;
      if (q.open && on) open++;
    }
    return { all, open: open / opens };
  }, [points, parseColour(warm)!.join(",")] as [typeof points, string]);
};
/** WCAG's contrast between two colours (0–255). */
const contrast = (a: number[], b: number[]) => {
  const light = (c: number[]) => c.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [high, low] = [light(a), light(b)].sort((p, q) => q - p);
  return (high + 0.05) / (low + 0.05);
};
/** Brings a house into view on a narrow screen (a focus does that), then lets it go. */
async function bringHouse(page: Page, id = COURSE.id) {
  await settle(page);
  await linkOf(page, id).focus();
  await settle(page);
  await linkOf(page, id).evaluate((el) => (el as HTMLElement).blur());
  await page.mouse.move(2, 2);
  await expect(linkOf(page, id)).not.toHaveAttribute("data-lit", "");
}

test("a project's house is lit at rest, more with a pointer or the focus, in both themes; its name is in its colour and never changes", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await bringHouse(page);
  const link = linkOf(page, COURSE.id), label = link.locator(".label");
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    await page.mouse.move(2, 2);
    await expect.poll(async () => (await state(page)).recolouring).toBe(false);
    /** Every colour of the name, and how it stands. */
    const looks = () => label.evaluate((el) => [el, ...el.querySelectorAll("*")].map((part) => {
      const { color, backgroundColor, borderTopColor, opacity, transform } = getComputedStyle(part);
      return { color, backgroundColor, borderTopColor, opacity, transform };
    }));
    const [paper, ink] = [await paperColour(page), await inkColour(page)].map((c) => `rgb(${c.replaceAll(",", ", ")})`);
    // The name wears the light's own amber, as a star's does its accent: legible as text, and no star's colour.
    const amber = await label.evaluate((el) => getComputedStyle(el.querySelector(".arrow")!).color);
    const rgb = (c: string) => c.match(/[\d.]+/g)!.slice(0, 3).map(Number);
    const [r, g, b] = rgb(amber);
    expect(r - g, `${theme}: ${amber} is an amber`).toBeGreaterThan(30);
    expect(g - b, `${theme}: ${amber} is an amber`).toBeGreaterThan(30);
    expect(contrast(rgb(amber), rgb(paper)), `${theme}: ${amber} on ${paper}`).toBeGreaterThanOrEqual(4.5);
    expect(amber).not.toBe(ink);
    await expect(label).toHaveCSS("border-top-color", amber);
    await expect(label.locator(".swatch")).toHaveCSS("background-color", amber);
    await expect.poll(async () => (await warmth(page, COURSE.slot)).open, `${theme}: the openings`).toBeGreaterThan(0.99);
    const rest = await warmth(page, COURSE.slot);
    expect(rest.all, `${theme}: and the air round them`).toBeGreaterThan(900);
    await expect(label).toHaveCSS("opacity", "1");
    // As a manifesto's: ink on the page's paper.
    await expect(label).toHaveCSS("background-color", paper);
    await expect(label).toHaveCSS("color", ink);
    const plain = await looks();
    // Still: no pulse.
    const strength = await onProbe(page, (p, id) => p.houseLight(id), COURSE.slot);
    await page.waitForTimeout(400);
    expect(await onProbe(page, (p, id) => p.houseLight(id), COURSE.slot)).toEqual(strength);
    for (const how of ["hover", "focus"] as const) {
      if (how === "hover") await link.hover();
      else {
        await linkOf(page, "wetware").focus();
        await page.keyboard.press("Tab");
        await expect(link).toBeFocused();
      }
      await expect.poll(async () => (await warmth(page, COURSE.slot)).all, `${theme}, ${how}`).toBeGreaterThan(rest.all * 1.15);
      await expect(link).toHaveAttribute("data-lit", "");
      await page.waitForTimeout(300); // longer than any of its transitions
      expect(await looks(), `${theme}, ${how}: the name as it was`).toEqual(plain);
      if (how === "focus") expect(await link.evaluate((el) => getComputedStyle(el, "::before").outlineColor)).toBe(amber);
      if (how === "focus") await link.evaluate((el) => (el as HTMLElement).blur());
      else await page.mouse.move(2, 2);
      await expect.poll(async () => (await warmth(page, COURSE.slot)).all, `${theme}, after ${how}`).toBe(rest.all);
    }
  }
});

test("a house's light pulses slowly, and stands still when paused, hidden or under About", async ({ page }) => {
  test.slow();
  await open(page);
  await bringHouse(page);
  const light = () => onProbe(page, (p, id) => p.houseLight(id)!, COURSE.slot);
  const seen: number[] = [];
  await page.waitForTimeout(900); // the focus that brought it into view has faded: only the pulse is left
  const before = await light(), start = Date.now();
  while (Date.now() - start < 6000) {
    seen.push((await light()).strength);
    await page.waitForTimeout(100);
  }
  const seconds = (Date.now() - start) / 1000, painted = (await light()).repaints - before.repaints;
  expect(Math.max(...seen) / Math.min(...seen), "seen to breathe").toBeGreaterThan(1.4);
  expect(Math.min(...seen), "and never out").toBeGreaterThan(0.3);
  expect(painted, "it is painted again").toBeGreaterThan(8);
  expect(painted / seconds, "at a low rate").toBeLessThan(9);
  const still = async (why: string) => {
    await page.waitForTimeout(300);
    const a = await light();
    await page.waitForTimeout(700);
    expect(await light(), why).toEqual(a);
    expect(a.strength, "still lit").toBeGreaterThan(0.3);
  };
  const moves = async () => {
    const a = await light();
    await expect.poll(async () => (await light()).repaints).toBeGreaterThan(a.repaints + 2);
  };
  const button = page.locator("[data-harbour-pause]");
  await button.click();
  await still("paused");
  await button.click();
  await moves();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await still("the tab hidden");
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await moves();
  await page.locator("#nav-about").click();
  await still("About open");
  await page.keyboard.press("Escape");
  await moves();
});

test("the houses' lights and names come last, with the others", async ({ page }) => {
  await open(page);
  await bringHouse(page);
  const label = linkOf(page, COURSE.id).locator(".label");
  const at = async (ms: number | null) => {
    await onProbe(page, (p, t) => p.holdEntrance(t), ms);
    await page.waitForTimeout(250);
    return { ...(await onProbe(page, (p, id) => p.houseLight(id)!, COURSE.slot)), name: await label.evaluate((el) => getComputedStyle(el).opacity) };
  };
  expect(await at(710), "the town whole, and dark").toMatchObject({ strength: 0, name: "0" });
  expect(await at(850), "the first windows on").toMatchObject({ strength: 0, name: "0" });
  const half = await at(1040);
  expect(half.strength).toBeGreaterThan(0.1);
  expect(half.name).toBe("0");
  await onProbe(page, (p) => p.holdEntrance(null), null);
  await expect(label).toHaveCSS("opacity", "1");
  await expect.poll(async () => (await at(null)).strength).toBeGreaterThan(half.strength);
});

test("without a visible project the town is the town: no light, no name", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/home", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/<a class="mark"[^>]*data-kind="project"[\s\S]*?<\/a>/g, "");
    await route.fulfill({ response, body });
  });
  await open(page);
  await expect(page.locator('a[data-harbour-link][data-kind="project"]')).toHaveCount(0);
  const { box } = lightOf(COURSE.slot), { land, windows } = picture();
  const { camera } = await state(page);
  const panes = new Set(windows.flatMap((w) => w.pixels.filter((_, i) => i % 2 === 0).map((x, i) => `${x},${w.pixels[i * 2 + 1]}`)));
  const points = Array.from({ length: box.width * box.height }, (_, k) => ({ x: box.x + (k % box.width), y: box.y + Math.floor(k / box.width), colour: 0 }))
    .filter((p) => p.x >= camera.x && p.x < camera.x + camera.cols && !panes.has(`${p.x},${p.y}`));
  for (const p of points) p.colour = land.pixels[(p.y - land.y) * land.width + p.x - land.x];
  const plain = points.filter((p) => p.colour === PAPER || p.colour === INK);
  expect(plain.length).toBeGreaterThan(1000);
  // (Paper, ink, or what the edge of the lighthouse's cone makes of the two: all of them greys, and the lamps' colour is not.)
  const warm = await onProbe(page, (p, pts) => pts.filter((q) => {
    const c = p.colourAt(q)!.split(",").map(Number);
    return Math.max(...c) - Math.min(...c) > 24;
  }).length, plain);
  expect(warm).toBe(0);
  expect(await onProbe(page, (p, id) => p.houseLight(id), COURSE.slot)).toBeNull();
});

const NAMED_SIZES = [[320, 568], [360, 740], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [844, 390], [932, 430], [1024, 600], [1280, 620], [1366, 660]] as const;

test("a house's name covers nothing, is never cut, and goes only with its house", async ({ page }) => {
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { labels, houses, last } = { labels: `${HARBOUR} .label`, houses: `${HARBOUR} a[data-kind="project"]`, last: { seen: 0 } };
  await open(page);
  // The pause button is there only with motion: its place is kept clear all the same.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const [width, height] of NAMED_SIZES) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => (await state(page)).camera.cols * (await state(page)).camera.unit).toBeGreaterThan(width * 0.8);
    for (const lang of ["it", "en"]) {
      if ((await page.locator("html").getAttribute("lang")) !== lang) await page.locator(".language-control").click();
      await page.waitForTimeout(100);
      const s = await state(page);
      // From one end of the pan to the other (one place where there is none).
      const stops = s.range.max > s.range.min ? [0, 0.25, 0.5, 0.75, 1] : [0];
      for (const share of stops) {
        if (stops.length > 1) await panTo(page, s.range.min + (s.range.max - s.range.min) * share);
        const at = `${width}×${height} ${lang}, pan ${share}`;
        const { camera } = await state(page);
        const seen = await page.evaluate(([label, house]) => {
          const box = (el: Element) => {
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, width: r.width, height: r.height };
          };
          const link = document.querySelector(house)!;
          const stage = box(document.querySelector("[data-harbour-stage]")!);
          return {
            stage, link: box(link), name: box(link.querySelector(".label")!), named: link.hasAttribute("data-named"), size: getComputedStyle(link.querySelector(".label")!).opacity,
            others: [...document.querySelectorAll(label)].filter((el) => !link.contains(el)).map(box),
            buttons: [...document.querySelectorAll("button, .navbar a")].map(box).filter((b) => b.width > 0),
          };
        }, [labels, houses]);
        const middle = { x: seen.link.x + seen.link.width / 2, y: seen.link.y + seen.link.height / 2 };
        const inside = middle.x > seen.stage.x + 20 && middle.x < seen.stage.x + seen.stage.width - 20 && middle.y > seen.stage.y && middle.y < seen.stage.y + seen.stage.height;
        const outside = middle.x < seen.stage.x || middle.x > seen.stage.x + seen.stage.width || middle.y > seen.stage.y + seen.stage.height;
        if (inside) expect(seen.named, `${at}: named`).toBe(true);
        if (outside) expect(seen.named, `${at}: gone with its house`).toBe(false);
        await expect(linkOf(page, COURSE.id).locator(".label"), at).toHaveCSS("opacity", seen.named ? "1" : "0");
        if (!seen.named) continue;
        last.seen++;
        const { name, stage } = seen;
        expect(name.x, at).toBeGreaterThanOrEqual(stage.x);
        expect(name.x + name.width, at).toBeLessThanOrEqual(stage.x + stage.width);
        expect(name.y, at).toBeGreaterThanOrEqual(stage.y);
        expect(name.y + name.height, at).toBeLessThanOrEqual(stage.y + stage.height);
        const world = await Promise.all([...STARS.map((star) => ({ x: star.x - 4, y: star.y - 4, width: 9, height: 9 })), LIGHTHOUSE_BOX].map(async (b) => {
          const p = await onProbe(page, (probe, q) => probe.toClient(q), { x: b.x, y: b.y });
          return { ...p, width: b.width * camera.unit, height: b.height * camera.unit };
        }));
        for (const [what, boxes] of Object.entries({ label: seen.others, button: seen.buttons, "star or lighthouse": world })) {
          for (const b of boxes) {
            const over = name.x < b.x + b.width && name.x + name.width > b.x && name.y < b.y + b.height && name.y + name.height > b.y;
            expect(over, `${at}: over a ${what} at ${Math.round(b.x)},${Math.round(b.y)}`).toBe(false);
          }
        }
      }
    }
  }
  expect(last.seen, "seen often enough to say so").toBeGreaterThan(30);
});

const middleOf = (b: { x: number; y: number; width: number; height: number }) => [b.x + b.width / 2, b.y + b.height / 2] as const;

test("only the house is pressed: its name lets the pointer through, as a manifesto's does", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[320, 640], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await open(page);
    await bringHouse(page);
    const link = linkOf(page, COURSE.id), label = link.locator(".label");
    await expect(label).toHaveCSS("opacity", "1");
    await expect(label).toHaveCSS("pointer-events", "none");
    const name = (await label.boundingBox())!;
    // All over the name, up to its ends, the scene itself is under the pointer.
    for (const fx of [0.02, 0.3, 0.5, 0.7, 0.98]) for (const fy of [0.1, 0.5, 0.9]) {
      const under = await page.evaluate(([x, y]) => {
        const el = document.elementFromPoint(x, y)!;
        return { link: !!el.closest("a"), stage: !!el.closest("[data-harbour-stage]"), cursor: getComputedStyle(el).cursor };
      }, [name.x + name.width * fx, name.y + name.height * fy]);
      expect(under, `${width}: at ${fx}, ${fy} of the name`).toMatchObject({ link: false, stage: true });
      expect(under.cursor).not.toBe("pointer");
    }
    const strength = await onProbe(page, (p, id) => p.houseLight(id)!.strength, COURSE.slot);
    await page.mouse.move(...middleOf(name));
    await page.waitForTimeout(300);
    await expect(link).not.toHaveAttribute("data-lit", "");
    expect(await onProbe(page, (p, id) => p.houseLight(id)!.strength, COURSE.slot)).toBe(strength);
    await page.mouse.click(...middleOf(name));
    await page.waitForTimeout(500);
    await expect(page, `${width}: a click on the name goes nowhere`).toHaveURL(/\/home$/);
    await page.mouse.click(...middleOf((await link.boundingBox())!));
    await expect(page, `${width}: a click on the house opens it`).toHaveURL(new RegExp(`${COURSE.href}$`));
  }
});

test("a house's target is the house as it is seen, and no more", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[320, 640], [1280, 800], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await open(page);
    await bringHouse(page);
    const link = linkOf(page, COURSE.id), box = (await link.boundingBox())!, name = (await link.locator(".label").boundingBox())!;
    const { unit } = (await state(page)).camera, { seen } = lightOf(COURSE.slot);
    expect(seen.height, "a tower").toBeGreaterThan(seen.width);
    const at = await onProbe(page, (p, q) => p.toClient(q), { x: seen.x, y: seen.y });
    const house = { x: at.x, y: at.y, width: seen.width * unit, height: seen.height * unit };
    for (const [from, size] of [["x", "width"], ["y", "height"]] as const) {
      expect(box[size], `${width}: ${size}`).toBeGreaterThanOrEqual(44);
      expect(box[size], `${width}: ${size}`).toBeLessThanOrEqual(Math.max(44, house[size] + 2));
      expect(box[from] + box[size] / 2, `${width}: over the house`).toBeCloseTo(house[from] + house[size] / 2, -0.5);
      expect(box[size], `${width}: all of it`).toBeGreaterThanOrEqual(house[size] - 2);
    }
    expect(name.x < box.x + box.width && name.x + name.width > box.x && name.y < box.y + box.height && name.y + name.height > box.y, `${width}: clear of its name`).toBe(false);
  }
});

test("touch: a house follows the stars' rule, and its name is not to tap", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.use.hasTouch, "touch devices only");
  await open(page);
  await bringHouse(page);
  const link = linkOf(page, COURSE.id), label = link.locator(".label");
  await expect(label).toHaveCSS("opacity", "1");
  await page.touchscreen.tap(...middleOf((await label.boundingBox())!));
  await page.waitForTimeout(500);
  await expect(link).not.toHaveAttribute("data-armed", "");
  await expect(page).toHaveURL(/\/home$/);
  // First its light, then its page.
  await link.tap();
  await expect(link).toHaveAttribute("data-armed", "");
  await expect(link).toHaveAttribute("data-lit", "");
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/home$/);
  await link.tap();
  await expect(page).toHaveURL(new RegExp(`${COURSE.href}$`));
});

test("no-JS list of links", async ({ browser, baseURL }, testInfo) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: testInfo.project.use.viewport,
    isMobile: testInfo.project.use.isMobile,
    hasTouch: testInfo.project.use.hasTouch,
  });
  const page = await context.newPage();
  try {
    await page.goto(`${baseURL}/home`);
    const list = page.locator(`${HARBOUR} .fallback`);
    await expect(list).toBeVisible();
    await expect(list.locator("a")).toHaveCount(PROJECTS.length);
    for (const [i, entry] of PROJECTS.entries()) {
      const link = list.locator("a").nth(i);
      await expect(link).toHaveAttribute("href", entry.href);
      await expect(link).toHaveAccessibleName(entry.title.it);
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    // The scene's own links wait for the script; the pause button too.
    await expect(page.locator("a[data-harbour-link]").first()).toBeHidden();
    await expect(page.locator("[data-harbour-pause]")).toBeHidden();
    await list.locator("a").first().click();
    await expect(page).toHaveURL(new RegExp(`${PROJECTS[0].href}$`));
  } finally {
    await context.close();
  }
});

for (const [when, breakIt] of [
  ["there is no 2D context", () => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      return this.matches("[data-harbour-canvas]") ? null : Reflect.apply(real, this, args);
    } as typeof real;
  }],
  ["its preparation fails", () => {
    CanvasRenderingContext2D.prototype.createImageData = () => {
      throw new Error("broken for the test");
    };
  }],
  ["its start fails", () => {
    const real = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.matches("[data-harbour-canvas]")) throw new Error("broken for the test");
      return Reflect.apply(real, this, args);
    };
  }],
] as const) {
  test(`the plain links show when ${when}`, async ({ page }) => {
    const said: string[] = [];
    page.on("console", (message) => message.type() === "error" && said.push(message.text()));
    await page.addInitScript(breakIt);
    await page.goto("/home");
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    const list = page.locator(`${HARBOUR} .fallback`);
    await expect(list).toBeVisible();
    await expect(page.getByRole("link", { name: PROJECTS[0].title.it }), "once, not twice").toHaveCount(1);
    await expect(page.locator("[data-harbour-pause]")).toBeHidden();
    // Nothing tells how to use a scene that is not there.
    await expect(page.locator(HARBOUR)).toHaveAccessibleDescription("");
    await expect(page.getByText(itMessages["hub.instructions"])).toHaveCount(0);
    // Nor does anything of it go on: a theme switch, a resize and a key find nobody (afterEach: no error either).
    await page.locator("#theme-toggle").click();
    await page.setViewportSize({ width: 700, height: 700 });
    await page.waitForTimeout(200);
    await expect(page.locator(`${HARBOUR}[data-harbour-stale], ${HARBOUR}[data-harbour-live], ${HARBOUR}[data-harbour-ticking], ${HARBOUR}[data-harbour-placed]`)).toHaveCount(0);
    expect(said.filter((text) => /broken for the test/.test(text))).toHaveLength(when.startsWith("its") ? 1 : 0);
    const link = list.locator("a").first(), box = (await link.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    // In the language chosen, and answering to the pointer.
    await page.locator(".language-control").click();
    await expect(link).toHaveAccessibleName(PROJECTS[0].title.en);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${PROJECTS[0].href}$`));
  });
}

test("the plain links are away while the harbour is there", async ({ page }) => {
  await open(page);
  await expect(page.locator(`${HARBOUR} .fallback`)).toBeHidden();
});

test("two fingers enlarge the page over the harbour too", async ({ page }) => {
  await open(page);
  const touch = await page.locator("a[data-harbour-link]").first().evaluate((link) => {
    const own: string[] = [];
    for (let element: Element | null = link; element; element = element.parentElement) own.push(getComputedStyle(element).touchAction ?? "auto");
    return own.filter((value) => !/^(auto|manipulation|)$/.test(value));
  });
  expect(touch.filter((value) => !value.includes("pinch-zoom"))).toEqual([]);
  // One finger sideways is still the town's.
  expect(touch.some((value) => value.includes("pan-y") && !value.includes("pan-x"))).toBe(true);
});

test("reduced motion is static", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const still = async () => {
    const a = await state(page);
    await page.waitForTimeout(400);
    const b = await state(page);
    return { time: b.time - a.time, observatory: [b.observatory.x, b.observatory.y], lighthouse: b.lighthouse.angle, camera: b.camera.x - a.camera.x };
  };
  await expect(page.locator("[data-harbour-pause]")).toBeHidden();
  // At rest on the first manifesto's star.
  const first = STARS.find((s) => s.id === PROJECTS[0].slot)!;
  expect(await still()).toEqual({ time: 0, observatory: [first.x, first.y], lighthouse: LIGHTHOUSE_BEAM.rest, camera: 0 });
  const rest = LIGHTHOUSE_BEAM.rest;
  // A pointer still aims (a gesture of the visitor's), at once.
  const sky = await pointOver(page, "sky", 0.7, 0.2);
  await page.mouse.move(sky.x, sky.y);
  await expect.poll(async () => (await state(page)).observatory.mode).toBe("pointer");
  expect((await state(page)).observatory.x).not.toBe(first.x);
  // A star opens without the wipe.
  await linkOf(page, "ai").click();
  await expect(page).toHaveURL(/\/manifest\/ai$/);

  // Motion allowed again: it moves; reduced mid-play: still at once, beams at rest.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  await page.mouse.move(2, 2);
  await expect(page.locator("[data-harbour-pause]")).toBeVisible();
  await expect.poll(async () => (await still()).time).toBeGreaterThan(0.2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("[data-harbour-pause]")).toBeHidden();
  await expect.poll(async () => {
    const s = await still();
    return [s.time, s.observatory, s.lighthouse];
  }).toEqual([0, [first.x, first.y], rest]);
});

test("pause button stills the scene and starts it again", async ({ page }) => {
  await open(page);
  const button = page.locator("[data-harbour-pause]");
  await expect(button).toBeVisible();
  await expect(button).toHaveAccessibleName(itMessages["hub.pause"]);
  await button.click();
  await expect(button).toHaveAccessibleName(itMessages["hub.resume"]);
  const a = await state(page);
  await page.waitForTimeout(400);
  const b = await state(page);
  expect(b.time).toBe(a.time);
  expect(b.lighthouse.angle).toBe(a.lighthouse.angle);
  await button.click();
  await expect(button).toHaveAccessibleName(itMessages["hub.pause"]);
  await expect.poll(async () => (await state(page)).time).toBeGreaterThan(b.time);
});

test("one ticker after back and forth", async ({ page }) => {
  await open(page);
  for (let visit = 0; visit < 2; visit++) {
    await linkOf(page, "ai").focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/manifest\/ai$/);
    await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
    if (visit === 0) await page.locator("#nav-back").click();
    else await page.goBack();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1);
    await expect(page.locator(HARBOUR)).toHaveAttribute("data-harbour-tickers", "1");
    const s = await state(page);
    expect(s.opening, `visit ${visit}`).toBeNull();
  }
  // One clock: a second ticker would run the scene's time twice as fast.
  await page.mouse.move(2, 2);
  const a = await state(page);
  await page.waitForTimeout(1000);
  const b = await state(page);
  expect(b.time - a.time).toBeGreaterThan(0.6);
  expect(b.time - a.time).toBeLessThan(1.4);
});

test("hidden tab pauses", async ({ page }) => {
  await open(page);
  const root = page.locator(HARBOUR);
  await expect(root).toHaveAttribute("data-harbour-tickers", "1");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(root).toHaveAttribute("data-harbour-tickers", "0");
  const a = await state(page);
  await page.waitForTimeout(400);
  expect((await state(page)).time).toBe(a.time);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(root).toHaveAttribute("data-harbour-tickers", "1");
  await expect.poll(async () => (await state(page)).time).toBeGreaterThan(a.time);
});

test("language switch updates labels", async ({ page }) => {
  await open(page);
  await expect(page.locator(HARBOUR)).toHaveAccessibleName(itMessages["hub.label"]);
  await expect(page.locator(HARBOUR)).toHaveAccessibleDescription(itMessages["hub.instructions"]);
  for (const entry of PROJECTS) await expect(linkOf(page, entry.id)).toHaveAccessibleName(entry.title.it);
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(HARBOUR)).toHaveAccessibleName(enMessages["hub.label"]);
  await expect(page.locator(HARBOUR)).toHaveAccessibleDescription(enMessages["hub.instructions"]);
  for (const entry of PROJECTS) {
    const link = linkOf(page, entry.id);
    await expect(link).toHaveAccessibleName(entry.title.en);
    await link.focus();
    await expect(link.locator('[data-locale="en"]')).toBeVisible();
    await expect(link.locator('[data-locale="en"]')).toHaveText(entry.title.en);
    await expect(link.locator('[data-locale="it"]')).toBeHidden();
  }
  await expect(page.locator("[data-harbour-pause]")).toHaveAccessibleName(enMessages["hub.pause"]);
});

test("axe passes in both themes", async ({ page }) => {
  await open(page);
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    // A label on screen, so its contrast is checked too.
    await linkOf(page, "ai").focus();
    await expect(linkOf(page, "ai").locator(".label")).toHaveCSS("opacity", "1");
    const results = await new AxeBuilder({ page }).include(HARBOUR).withTags(["wcag2a", "wcag2aa", "wcag21aa", "best-practice"]).analyze();
    expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })), theme).toEqual([]);
  }
});

test("charcoal tokens", async ({ page }) => {
  await open(page);
  const tokens = () => page.evaluate(() => {
    const read = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim().toLowerCase();
    return { background: read("--background"), foreground: read("--foreground"), line: read("--line"), controlHover: read("--control-hover"), buttonForeground: read("--button-foreground"), buttonBackground: read("--button-background") };
  });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await tokens()).toMatchObject({ background: "#171717", controlHover: "#262626", line: "#3a3a3a", buttonForeground: "#171717" });
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#171717");
  await page.locator("#theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await tokens()).toMatchObject({ foreground: "#171717", buttonBackground: "#171717" });
  // The theme switch recolours the scene and keeps the camera and the aim (the pointer stays over the sky).
  await settle(page);
  const sky = await pointOver(page, "sky", 0.3, 0.2);
  await page.mouse.move(sky.x, sky.y);
  await expect.poll(async () => (await state(page)).observatory.mode).toBe("pointer");
  const before = await state(page);
  await page.locator("#theme-toggle").evaluate((button) => (button as HTMLElement).click());
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const after = await state(page);
  expect(after.camera).toEqual(before.camera);
  expect(after.observatory.mode).toBe("pointer");
});

test("a theme switch while the scene is being coloured ends in the new theme", async ({ page }) => {
  // Switch to the light theme the moment the layers start being coloured (in dark): mid-preparation.
  await page.addInitScript(() => {
    const watch = new MutationObserver(() => {
      if (document.querySelector<HTMLElement>("[data-harbour]")?.dataset.harbourPreparing !== "colour") return;
      document.documentElement.dataset.theme = "light";
      (window as Window & { __switchedWhileColouring?: boolean }).__switchedWhileColouring = true;
      watch.disconnect();
    });
    watch.observe(document, { subtree: true, attributes: true, attributeFilter: ["data-harbour-preparing"] });
  });
  await open(page);
  expect(await page.evaluate(() => (window as Window & { __switchedWhileColouring?: boolean }).__switchedWhileColouring)).toBe(true);
  await expect(page.locator(HARBOUR)).not.toHaveAttribute("data-harbour-preparing", /.*/);
  // The empty sky along the stage's top rows is the light theme's paper, not the dark theme's.
  const paperShare = () => onProbe(page, (p) => {
    const { camera } = p.state();
    let paper = 0, total = 0;
    for (let x = camera.x + 2; x < camera.x + camera.cols - 2; x += 7) {
      const colour = p.colourAt({ x, y: camera.y + 3 });
      if (colour === null) continue;
      total++;
      if (colour === "242,239,231") paper++;
    }
    return total ? paper / total : 0;
  }, null);
  await expect.poll(paperShare).toBeGreaterThan(0.7);
});

test("a project house lights on hover", async ({ page }) => {
  // Test-only fixture (marks.ts): a project in a house, added before the scene mounts. Nothing in the
  // site sets window.__harbourFixture; the registry's own project is in tests/learn.spec.ts.
  const fixture: FixtureEntry[] = [{ id: "test-house", kind: "project", href: "/about", title: { it: "Casa di prova", en: "Test house" }, slot: "borgo-3" }];
  await page.addInitScript((entries) => {
    window.__harbourFixture = entries;
  }, fixture);
  await open(page);
  await settle(page);
  const link = linkOf(page, "test-house");
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAccessibleName("Casa di prova");
  // In registry order, after the manifestos.
  expect(await page.locator("a[data-harbour-link]").evaluateAll((links) => links.map((l) => l.getAttribute("data-id")))).toEqual([...PROJECTS.map((p) => p.id), "test-house"]);
  // Brought into view first on narrow screens (a focus does that), then hovered.
  await link.focus();
  await link.evaluate((el) => (el as HTMLElement).blur());
  await expect(link).not.toHaveAttribute("data-lit", "");
  await link.hover();
  await expect(link).toHaveAttribute("data-lit", "");
  await expect(link.locator(".label")).toHaveCSS("opacity", "1");
  // Any project's name is in the lamps' colour, not this one's or that one's.
  const border = (id: string) => linkOf(page, id).locator(".label").evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(await border("test-house")).toBe(await border(COURSE.id));
  expect(await border("test-house")).not.toBe(await border("ai"));
  const windows = await onProbe(page, (p) => p.windowsOn("borgo-3"), null);
  expect(windows.total).toBeGreaterThan(0);
  expect(windows.on).toBe(windows.total);
  // Away from it, it goes dark again (its windows back to the town's own rhythm).
  await page.mouse.move(2, 2);
  await expect(link).not.toHaveAttribute("data-lit", "");
});

// --- The observatory's spot ------------------------------------------------------------------------

/**
 * Whether the canvas shows ink at each point where the painted sky has none (its own stars left out), as a
 * share of those points: the light's own dots.
 */
async function lightShare(page: Page, points: Point[]): Promise<number> {
  const world = picture();
  const dark = points.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })).filter((p) =>
    p.y >= 0 && p.y < HORIZON && world.sky[p.y * world.width + p.x] === PAPER
    && !world.twinkles.some((t) => Math.abs(t.x - p.x) < 5 && Math.abs(t.y - p.y) < 5)
    && !STARS.some((s) => Math.abs(s.x - p.x) < 30 && Math.abs(s.y - p.y) < 30));
  expect(dark.length, "enough empty sky to measure").toBeGreaterThan(30);
  return onProbe(page, (p, [pts, ink]) => pts.filter((q) => p.colourAt(q) === ink).length / pts.length, [dark, await inkColour(page)] as [Point[], string]);
}
const ringOf = (c: Point, from: number, to: number): Point[] => {
  const points: Point[] = [];
  for (let y = -Math.ceil(to); y <= to; y++) for (let x = -Math.ceil(to); x <= to; x++) if (Math.hypot(x, y) >= from && Math.hypot(x, y) < to) points.push({ x: c.x + x, y: c.y + y });
  return points;
};

test("the observatory lights one spot: a pool at the pointer, nothing past it", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    await expect.poll(async () => (await state(page)).recolouring).toBe(false);
    const { camera } = await state(page);
    const { origin } = (await onProbe(page, (p) => p.beams(), null)).observatory;
    const right = camera.x + camera.cols;
    const targets: [string, Point][] = [
      ["near the dome", { x: origin.x + 40, y: HORIZON - 60 }],
      ["far", { x: origin.x + 300, y: camera.y + 70 }],
      ["far, low", { x: origin.x - 420, y: HORIZON - 90 }],
      ["the top edge", { x: origin.x - 60, y: camera.y + 1 }],
      ["the right edge", { x: right - 2, y: camera.y + 110 }],
      ["the top left corner", { x: camera.x + 2, y: camera.y + 2 }],
    ];
    for (const [name, want] of targets) {
      const at = await onProbe(page, (p, w) => p.toClient(w), want);
      await page.mouse.move(at.x, at.y);
      // At the pointer; at an edge, as near as the whole pool fits.
      const target = {
        x: Math.max(camera.x + OBSERVATORY_POOL, Math.min(right - OBSERVATORY_POOL, want.x)),
        y: Math.max(camera.y + OBSERVATORY_POOL, want.y),
      };
      await expect.poll(async () => {
        const { observatory: o } = await state(page);
        return Math.hypot(o.x - target.x, o.y - target.y);
      }, `${theme}, ${name}`).toBeLessThan(1.5);
      await page.waitForTimeout(60);
      const o = (await state(page)).observatory;
      const middle = await lightShare(page, ringOf(o, 0, OBSERVATORY_POOL * 0.5)), rim = await lightShare(page, ringOf(o, OBSERVATORY_POOL * 0.88, OBSERVATORY_POOL * 0.98));
      expect(middle, `${theme}, ${name}: the pool`).toBeGreaterThan(0.35);
      expect(rim, `${theme}, ${name}: soft at its rim`).toBeLessThan(0.2);
      // Past it, all round but where the beam comes from: nothing.
      const back = Math.atan2(origin.y - o.y, origin.x - o.x);
      const past = ringOf(o, OBSERVATORY_POOL + 2, OBSERVATORY_POOL + 40).filter((p) => {
        const off = Math.atan2(p.y - o.y, p.x - o.x) - back;
        return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > 0.8 && p.y < HORIZON - 58 && p.x >= camera.x && p.x < right && p.y >= camera.y;
      });
      expect(await lightShare(page, past), `${theme}, ${name}: nothing past the pool`).toBe(0);
      // The beam on the way: there, and fainter than the pool.
      const length = Math.hypot(origin.x - o.x, origin.y - o.y);
      const way = ringOf({ x: (o.x + origin.x) / 2, y: (o.y + origin.y) / 2 }, 0, 9).filter((p) => p.y < HORIZON - 58);
      if (length > 220 && way.length > 100) {
        const beam = await lightShare(page, way);
        expect(beam, `${theme}, ${name}: the beam`).toBeGreaterThan(0.02);
        expect(beam).toBeLessThan(middle / 2);
      }
    }
  }
});

test("a star under the beam but outside the pool stays unlit; a pointer below the horizon keeps the light on it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  await settle(page);
  const star = STARS.find((s) => s.id === "ai")!;
  const { origin } = (await onProbe(page, (p) => p.beams(), null)).observatory;
  const to = async (want: Point) => {
    const at = await onProbe(page, (p, w) => p.toClient(w), want);
    await page.mouse.move(at.x, at.y);
  };
  const target = { x: origin.x + (star.x - origin.x) * 1.3, y: origin.y + (star.y - origin.y) * 1.3 };
  await to(target);
  await expect.poll(async () => {
    const { observatory: o } = await state(page);
    return Math.hypot(o.x - target.x, o.y - target.y);
  }).toBeLessThan(1.5);
  expect((await state(page)).lit, "the beam passes over it").toEqual([]);
  await expect(linkOf(page, "ai")).not.toHaveAttribute("data-lit", "");
  // Within the pool's reach of the star: lit.
  await to({ x: star.x + 30, y: star.y - 6 });
  await expect.poll(async () => (await state(page)).lit).toEqual(["ai"]);
  // Down over the sea: the pointer has left the sky, and the light goes back to a manifesto's star.
  await to({ x: 1650, y: HORIZON + 160 });
  await expect.poll(async () => (await state(page)).lit.length, { timeout: 9000 }).toBe(1);
  expect((await state(page)).observatory.mode).toBe("auto");
});

test("a hovered or focused star has the light, for as long as it is", async ({ page }) => {
  test.slow();
  await open(page);
  await settle(page);
  const star = STARS.find((s) => s.id === "wetware")!;
  const on = async () => {
    const { observatory: o } = await state(page);
    return Math.hypot(o.x - star.x, o.y - star.y);
  };
  await linkOf(page, "wetware").hover({ position: { x: 6, y: 6 } });
  await expect.poll(on, "on the star, not on the pointer").toBeLessThan(0.1);
  await page.waitForTimeout(4600); // past the pointer's hold
  expect(await on()).toBeLessThan(0.1);
  expect((await state(page)).observatory.mode).toBe("pointer");
  await page.mouse.move(2, 2);
  await linkOf(page, "ai").focus();
  await expect.poll(async () => (await state(page)).lit).toEqual(["ai"]);
  await linkOf(page, "wetware").focus();
  await expect.poll(on).toBeLessThan(0.1);
  await expect.poll(async () => (await state(page)).lit).toEqual(["wetware"]);
});

// --- The light theme's colours -----------------------------------------------------------------------

test("in the light theme the stars and the lamp are vivid, and larger in their colour", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("portfolio-theme", "light"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const away = await pointOver(page, "sky", 0.95, 0.05);
  await page.mouse.move(away.x, away.y);
  await expect.poll(async () => (await state(page)).lit).toEqual([]);
  await page.waitForTimeout(80);
  const lamp = picture().lighthouseLamp;
  // Pixels in the colour within the radius, at rest: before this change 110, 188 and 220 (in the old
  // colours); now at least half as many again.
  const cases = [
    { name: "ai", at: STARS.find((s) => s.id === "ai")!, radius: 22, value: "var(--harbour-ai)", global: "var(--manifest)", least: 250 },
    { name: "wetware", at: STARS.find((s) => s.id === "wetware")!, radius: 22, value: "var(--harbour-wetware)", global: "var(--wetware)", least: 350 },
    { name: "lamp", at: { x: Math.floor(lamp.x), y: lamp.y }, radius: 28, value: "var(--harbour-warm)", global: "var(--foreground)", least: 330 },
  ];
  const rgbOf = (value: string) => page.locator(HARBOUR).evaluate((root, v) => {
    const probeEl = document.createElement("i");
    probeEl.style.color = v;
    root.append(probeEl);
    const c = getComputedStyle(probeEl).color.match(/\d+/g)!.slice(0, 3).map(Number);
    probeEl.remove();
    return c;
  }, value);
  const chroma = (c: number[]) => Math.max(...c) - Math.min(...c);
  for (const { name, at, radius, value, global, least } of cases) {
    const colour = await rgbOf(value);
    expect(chroma(colour), `${name}: vivid`).toBeGreaterThan(120);
    expect(chroma(colour), `${name}: more than the text's colour`).toBeGreaterThan(chroma(await rgbOf(global)) * 1.8);
    const count = await onProbe(page, (p, [c, r, want]) => {
      let n = 0;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.hypot(dx, dy) <= r && p.colourAt({ x: c.x + dx, y: c.y + dy }) === want) n++;
      return n;
    }, [{ x: at.x, y: at.y }, radius, colour.join(",")] as [Point, number, string]);
    expect(count, `${name}: pixels in its colour`).toBeGreaterThan(least);
  }
  // The label keeps the manifesto's own accent, which has the contrast for text.
  expect(await linkOf(page, "ai").locator(".arrow").evaluate((el) => getComputedStyle(el).color)).toBe(`rgb(${(await rgbOf("var(--manifest)")).join(", ")})`);
});

test("a label leaves the other star in view on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  for (const id of ["ai", "wetware"]) {
    await linkOf(page, id).focus();
    await expect(linkOf(page, id).locator(".label")).toHaveCSS("opacity", "1");
    const label = (await linkOf(page, id).locator(".label").boundingBox())!;
    for (const other of ["ai", "wetware"]) {
      const mark = (await linkOf(page, other).boundingBox())!;
      const c = { x: mark.x + mark.width / 2, y: mark.y + mark.height / 2 };
      const over = c.x > label.x - 10 && c.x < label.x + label.width + 10 && c.y > label.y - 10 && c.y < label.y + label.height + 10;
      expect(over, `${id}'s label over ${other}`).toBe(false);
    }
  }
});

// --- The entrance ------------------------------------------------------------------------------------

test("the entrance runs once, in about a second, and none under reduced motion", async ({ page }, info) => {
  await open(page);
  await expect.poll(async () => (await state(page)).entrance.phase).toBe("done");
  const { ms } = (await state(page)).entrance;
  expect(ms, "about a second").toBeGreaterThanOrEqual(1080);
  expect(ms).toBeLessThan(info.project.name.endsWith("webkit") ? 2400 : 1700); // (slow frames do not run its clock ahead)
  await expect(page.locator(HARBOUR)).not.toHaveAttribute("data-harbour-entering", "");
  // Every arrival plays it, the router's too.
  await linkOf(page, "ai").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await page.locator("#nav-back").click();
  await expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1);
  await expect.poll(async () => (await state(page)).entrance.phase).toBe("done");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  expect((await state(page)).entrance).toEqual({ phase: "none", ms: 0 });
});

test.describe(() => {
test.use({ deviceScaleFactor: 1 }); // the framing below depends on the density
test("the entrance: the sky and the sea compose from the horizon, then the island, then the lights come on", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  await expect.poll(async () => (await state(page)).entrance.phase).toBe("done");
  const paper = await paperColour(page);
  const { camera } = await state(page);
  /** The share of a box of the world that is not bare paper. */
  const drawn = async (x: number, y: number, w: number, h: number) =>
    1 - await paperShareAt(page, Array.from({ length: 1200 }, (_, i) => ({ x: x + ((i * 7) % w), y: y + ((i * 13) % h) })), paper);
  const at = async (ms: number) => {
    await onProbe(page, (p, t) => p.holdEntrance(t), ms);
    await page.waitForTimeout(150);
    return {
      horizon: await drawn(camera.x, HORIZON - 4, camera.cols, 8),
      sky: await drawn(camera.x, camera.y, camera.cols, 60),
      shore: await drawn(1100, 640, 200, 40),
      hill: await drawn(1100, 430, 200, 60),
      lamp: await onProbe(page, (p, [c, colour]) => {
        let n = 0;
        for (let y = 0; y < 60; y++) for (let x = -20; x < 20; x++) if (p.colourAt({ x: c.x + x, y: c.y + 24 + y }) !== colour) n++;
        return n;
      }, [{ x: 1548, y: 670 }, paper] as [Point, string]),
    };
  };
  const start = await at(0);
  expect(start.horizon).toBeLessThan(0.2);
  expect([start.sky, start.shore, start.hill], "bare paper").toEqual([0, 0, 0]);
  const water = await at(200);
  expect(water.horizon, "the horizon first").toBeGreaterThan(0.15);
  expect([water.shore, water.hill], "an empty place where the island will be").toEqual([0, 0]);
  const shore = await at(450);
  expect(shore.sky, "the sky is there").toBeGreaterThan(0);
  expect(shore.shore, "the island from its shore").toBeGreaterThan(0.1);
  expect(shore.hill, "its top not yet").toBe(0);
  const whole = await at(710);
  expect(whole.hill).toBeGreaterThan(0.1);
  expect((await state(page)).lit, "no label before the lights are on").toEqual([]);
  await onProbe(page, (p) => p.holdEntrance(null), null);
  await expect.poll(async () => (await state(page)).entrance.phase).toBe("done");
  await expect.poll(async () => (await state(page)).lit.length).toBe(1);
});
});

test("a mark focused while the scene is painted or arrives is usable and shows at once", async ({ page }) => {
  // Focused as soon as the script has placed the links, before the first frame.
  await page.addInitScript(() => {
    new MutationObserver((_, self) => {
      const root = document.querySelector("[data-harbour][data-harbour-placed]");
      if (!root) return;
      self.disconnect();
      const link = root.querySelector<HTMLElement>('a[data-harbour-link][data-id="wetware"]')!;
      link.focus({ focusVisible: true } as FocusOptions);
      Reflect.set(window, "__early", { focused: document.activeElement === link, live: root.hasAttribute("data-harbour-live") });
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-harbour-placed"] });
  });
  await open(page, "/home", false);
  expect(await page.evaluate(() => Reflect.get(window, "__early"))).toEqual({ focused: true, live: false });
  const link = linkOf(page, "wetware");
  await expect(link).toBeFocused();
  const stage = (await page.locator("[data-harbour-stage]").boundingBox())!, box = (await link.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(stage.x - 1);
  // It ends the entrance: the town is there, its star whole and in its colour, its label showing.
  expect((await state(page)).entrance.phase).toBe("none");
  await page.waitForTimeout(150);
  await expect(link.locator(".label")).toHaveCSS("opacity", "1");
  const accent = await page.locator(HARBOUR).evaluate((root) => {
    const probeEl = document.createElement("i");
    probeEl.style.color = "var(--wetware)";
    root.append(probeEl);
    const c = getComputedStyle(probeEl).color.match(/\d+/g)!.slice(0, 3).join(",");
    probeEl.remove();
    return c;
  });
  const star = STARS.find((s) => s.id === "wetware")!;
  const coloured = await onProbe(page, (p, [c, want]) => {
    let n = 0;
    for (let dy = -14; dy <= 14; dy++) for (let dx = -14; dx <= 14; dx++) if (p.colourAt({ x: c.x + dx, y: c.y + dy }) === want) n++;
    return n;
  }, [{ x: star.x, y: star.y }, accent] as [Point, string]);
  expect(coloured, "the star, lit").toBeGreaterThan(150);
});

test("HOME on the home brings a panned view back", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await settle(page);
  const home = (await state(page)).camera.x;
  const press = () => page.locator(".nav-home").click();
  await press();
  expect((await state(page)).cameraMoving, "nothing to do").toBe(false);
  const stage = (await page.locator("[data-harbour-stage]").boundingBox())!;
  const pan = async () => {
    const y = stage.y + stage.height * 0.85;
    await page.mouse.move(stage.x + 280, y);
    await page.mouse.down();
    await page.mouse.move(stage.x + 120, y, { steps: 6 });
    await page.waitForTimeout(120);
    await page.mouse.up();
    await settle(page);
    expect((await state(page)).camera.x).not.toBe(home);
  };
  await pan();
  const away = (await state(page)).camera.x;
  const path = await page.evaluate(async () => {
    const root = document.querySelector<HTMLElement>("[data-harbour]")!;
    const seen: number[] = [];
    const start = performance.now();
    document.querySelector<HTMLElement>(".nav-home")!.click();
    do {
      await new Promise((done) => requestAnimationFrame(done));
      seen.push(root.harbourProbe!.state().camera.x);
    } while (root.harbourProbe!.state().cameraMoving && performance.now() - start < 3000);
    return { ms: performance.now() - start, seen };
  });
  expect((await state(page)).camera.x).toBe(home);
  expect(path.seen.some((x) => x !== home && x !== away), "it eases").toBe(true);
  expect(path.ms).toBeGreaterThan(250);
  expect(path.ms).toBeLessThan(1000);
  // At once under reduced motion.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await pan();
  await press();
  await expect.poll(async () => (await state(page)).camera.x).toBe(home);
  await expect(page).toHaveURL(/\/home$/);
});

test("HOME during a star's wipe leaves the opening alone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await settle(page);
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('a[data-harbour-link][data-id="ai"]')!.click();
    document.dispatchEvent(new CustomEvent("harbour:home"));
  });
  const s = await state(page);
  expect(s.opening).toBe("ai");
  expect(s.cameraMoving).toBe(false);
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  // The listener went with the page.
  await page.evaluate(() => document.dispatchEvent(new CustomEvent("harbour:home")));
});

// --- A theme switch under way ------------------------------------------------------------------------

test("the picture changes with the page on a theme switch, and a second switch midway ends right", async ({ page }) => {
  await open(page);
  await settle(page);
  const filterOf = () => page.locator("[data-harbour-canvas]").evaluate((el) => getComputedStyle(el).filter);
  expect(await filterOf()).toBe("none");
  // One switch: in the same task the last frame is already shown in negative, until the recolouring is done.
  const first = await page.evaluate(async () => {
    document.querySelector<HTMLElement>("#theme-toggle")!.click();
    await Promise.resolve();
    const root = document.querySelector<HTMLElement>("[data-harbour]")!;
    return { recolouring: root.harbourProbe!.state().recolouring, filter: getComputedStyle(root.querySelector("canvas")!).filter };
  });
  expect(first.recolouring).toBe(true);
  expect(first.filter).toContain("invert(1)");
  await expect.poll(async () => (await state(page)).recolouring).toBe(false);
  expect(await filterOf()).toBe("none");
  // Light now. Twice in a row, the second while the first is under way: light again, never in negative.
  const twice = await page.evaluate(async () => {
    const toggle = document.querySelector<HTMLElement>("#theme-toggle")!;
    const root = document.querySelector<HTMLElement>("[data-harbour]")!;
    toggle.click();
    // Between two slices: a timer or a frame can come after the whole recolouring, whose slices go first.
    const tasks = (window as { scheduler?: { postTask?(run: () => void, options: { priority: string }): Promise<void> } }).scheduler;
    await (tasks?.postTask ? tasks.postTask(() => {}, { priority: "user-blocking" }) : new Promise<void>((done) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => done();
      channel.port2.postMessage(0);
    }));
    const midway = root.harbourProbe!.state().recolouring;
    toggle.click();
    await Promise.resolve();
    return { midway, stale: root.hasAttribute("data-harbour-stale") };
  });
  expect(twice).toEqual({ midway: true, stale: false });
  await expect.poll(async () => (await state(page)).recolouring).toBe(false);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const { camera } = await state(page);
  const row = Array.from({ length: Math.min(400, camera.cols - 4) }, (_, i) => ({ x: camera.x + 2 + i, y: camera.y + 3 }));
  await expect.poll(() => paperShareAt(page, row, "242,239,231")).toBeGreaterThan(0.7);
});

test("leaving the page while the scene is being recoloured", async ({ page }) => {
  await open(page);
  await settle(page);
  // Away mid-recolour, by the router: no error (afterEach), and the next visit is in the new theme.
  const midway = await page.evaluate(async () => {
    const root = document.querySelector<HTMLElement>("[data-harbour]")!;
    const swapped = new Promise<boolean>((done) => document.addEventListener("astro:before-swap", () => {
      document.querySelector<HTMLElement>("#theme-toggle")!.click();
      queueMicrotask(() => done(root.harbourProbe?.state().recolouring ?? true));
    }, { once: true, capture: true }));
    const link = document.createElement("a");
    link.href = "/manifest/ai";
    root.append(link);
    link.click();
    return swapped;
  });
  expect(midway).toBe(true);
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.waitForTimeout(400);
  await page.locator("#nav-back").click();
  await expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1);
  await expect.poll(async () => (await state(page)).recolouring).toBe(false);
  expect(await paperColour(page)).toBe("242,239,231");
  await expect(page.locator(HARBOUR)).toHaveAttribute("data-harbour-tickers", "1");
});

test.describe(() => {
test.use({ deviceScaleFactor: 1 }); // the framing below depends on the density
test("a house below a short stage is off, and back on a taller one", async ({ page }) => {
  const fixture: FixtureEntry[] = [{ id: "test-house", kind: "project", href: "/about", title: { it: "Casa di prova", en: "Test house" }, slot: "borgo-3" }];
  await page.addInitScript((entries) => {
    window.__harbourFixture = entries;
  }, fixture);
  await page.setViewportSize({ width: 844, height: 390 });
  await open(page);
  const link = linkOf(page, "test-house");
  await expect(link).toHaveAttribute("data-off", "");
  await expect(link).toHaveCSS("pointer-events", "none");
  await expect(linkOf(page, "ai")).not.toHaveAttribute("data-off", "");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(link).not.toHaveAttribute("data-off", "");
  await expect(link).toHaveCSS("pointer-events", "auto");
});
});
