// The project links laid over the scene (HarbourHub.astro renders one per registry entry): each finds its
// structure in the world — a star, a house or a boat — follows it as the camera moves, and says when it
// is lit (data-lit), which shows its label. A house's label is always there (data-named, HarbourHub.astro):
// it has a place of its own over its house, clear of everything else on the stage. Only the structure is
// pressed, never the label: a star's link is a square on it, a house's is the house as it is seen. Their order
// in the DOM is the registry's, so Tab follows it.
// A test can add a fixture entry before the scene mounts (window.__harbourFixture, see below): it is made
// like the others, by copying the first link.

import { topOf } from "./art/houses";
import { LIGHTHOUSE_BOX } from "./art/lighthouse";
import type { Box, Camera, Point, Size } from "./iso";
import { worldToClient } from "./iso";
import { LIGHTHOUSE, LOTS, MOORINGS, OBSERVATORY, STARS, lotCentre, terrainAt, type Lot, type Mooring, type StarSlot } from "./world";

export type MarkKind = "manifest" | "project" | "experiment";

export interface Mark {
  link: HTMLAnchorElement;
  id: string;
  kind: MarkKind;
  /** The world point the link is centred on. */
  anchor: Point;
  star?: StarSlot;
  lot?: Lot;
  mooring?: Mooring;
  /** A house as it is seen (houselight.ts), once the town is painted. */
  seen?: Box;
  lit: boolean;
  /** The link's and its label's widths (CSS px), measured by placeMarks when asked to. */
  size?: { link: number; label: number; height: number };
}

/** A registry-shaped entry a test may inject before the scene mounts. */
export interface FixtureEntry {
  id: string;
  kind: MarkKind;
  href: string;
  title: { it: string; en: string };
  slot: string;
}

declare global {
  interface Window {
    /** Test-only: extra registry entries, read once when the scene mounts, in test builds only. */
    __harbourFixture?: FixtureEntry[];
  }
}

/** The middle of a lot's roof: where its link and label sit. */
function lotAnchor(lot: Lot): Point {
  const c = lotCentre(lot);
  const z = Math.max(0, terrainAt(Math.round(c.x), Math.round(c.y)).z);
  return { x: c.x, y: c.y - z - lot.height - 4 };
}

function addFixtures(container: HTMLElement): void {
  const entries = window.__harbourFixture;
  const proto = container.querySelector<HTMLAnchorElement>("a[data-harbour-link]");
  if (!entries?.length || !proto) return;
  for (const entry of entries) {
    if (container.querySelector(`a[data-harbour-link][data-id="${CSS.escape(entry.id)}"]`)) continue;
    const link = proto.cloneNode(true) as HTMLAnchorElement;
    link.dataset.id = entry.id;
    link.dataset.kind = entry.kind;
    link.dataset.slot = entry.slot;
    link.href = entry.href;
    link.removeAttribute("style"); // its colour is its kind's
    for (const locale of ["it", "en"] as const) {
      const text = link.querySelector(`[data-locale="${locale}"]`);
      if (text) text.textContent = entry.title[locale];
    }
    container.append(link);
  }
}

/** The scene's links, each tied to its structure (links whose slot does not exist are left alone). */
export function collectMarks(container: HTMLElement): Mark[] {
  if (import.meta.env.MODE === "test") addFixtures(container); // test builds only (playwright.config.ts)
  const marks: Mark[] = [];
  for (const link of container.querySelectorAll<HTMLAnchorElement>("a[data-harbour-link]")) {
    const kind = link.dataset.kind as MarkKind;
    const slot = link.dataset.slot ?? "";
    const id = link.dataset.id ?? slot;
    if (kind === "manifest") {
      const star = STARS.find((s) => s.id === slot);
      if (star) marks.push({ link, id, kind, anchor: { x: star.x, y: star.y }, star, lit: false });
    } else if (kind === "project") {
      const lot = LOTS.find((l) => l.id === slot);
      if (lot) marks.push({ link, id, kind, anchor: lotAnchor(lot), lot, lit: false });
    } else if (kind === "experiment") {
      const mooring = MOORINGS.find((m) => m.id === slot);
      if (mooring) marks.push({ link, id, kind, anchor: { x: mooring.x, y: mooring.y - 8 }, mooring, lit: false });
    }
  }
  return marks;
}

/** Kept free round a house's label, and between it and its house (CSS px). */
const NAME_CLEAR = 6;
/** A house's name goes with it out of the view: its middle stays at least this far inside the label's ends (CSS px). */
const NAME_HOLD = 8;

/**
 * Where the top left corner of a house's name goes (CSS px on the stage): over the house, under it or
 * beside it, whole on the stage and clear of `avoid`; of `rather` too, if it can be. Over and under it
 * slides along as far as it must. Null when there is no such place: the house is out of the view, or as
 * good as out.
 */
export function placeName(house: Box, label: Size, stage: Size, avoid: readonly Box[], rather: readonly Box[] = []): Point | null {
  const middle = house.x + house.width / 2;
  const fits = (p: Point, clear: readonly Box[]) =>
    p.x >= LABEL_MARGIN && p.y >= LABEL_MARGIN && p.x + label.width <= stage.width - LABEL_MARGIN && p.y + label.height <= stage.height - LABEL_MARGIN
    && !clear.some((o) => p.x < o.x + o.width + NAME_CLEAR && p.x + label.width > o.x - NAME_CLEAR && p.y < o.y + o.height + NAME_CLEAR && p.y + label.height > o.y - NAME_CLEAR);
  const least = Math.max(LABEL_MARGIN, middle - label.width + NAME_HOLD), most = Math.min(stage.width - LABEL_MARGIN - label.width, middle - NAME_HOLD);
  if (least > most) return null;
  const centred = Math.max(least, Math.min(most, middle - label.width / 2));
  for (const clear of [[...avoid, ...rather], avoid]) {
    // (Pushed aside by something, it stops just past it.)
    const across = [centred, ...clear.flatMap((o) => [o.x - NAME_CLEAR - label.width, o.x + o.width + NAME_CLEAR])]
      .filter((x) => x >= least && x <= most)
      .sort((p, q) => Math.abs(p - centred) - Math.abs(q - centred));
    const beside = house.y + house.height * 0.4 - label.height / 2;
    const places = [
      ...across.map((x) => ({ x, y: house.y - NAME_CLEAR - label.height })),
      { x: house.x + house.width + NAME_CLEAR, y: beside },
      { x: house.x - NAME_CLEAR - label.width, y: beside },
      ...across.map((x) => ({ x, y: house.y + house.height + NAME_CLEAR })),
    ];
    const place = places.find((p) => fits(p, clear));
    if (place) return place;
  }
  return null;
}

/** The smallest a target gets (CSS px, HarbourHub.astro). */
const TARGET = 44;
/** A house from its highest point to its foot (world px). */
function lotBox(lot: Lot): Box {
  const anchor = lotAnchor(lot), top = anchor.y + 4 - topOf(lot);
  return { x: lot.x - lot.b, y: top, width: lot.a + lot.b, height: topOf(lot) + lot.height + (lot.a + lot.b) / 4 };
}
/** The box that holds two. */
function around(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
}
/** What a house's name never covers: the lighthouse with its lamp's glow. And would rather not: the observatory. */
const TOWER: Box = { x: LIGHTHOUSE.x - 28, y: LIGHTHOUSE_BOX.y, width: 56, height: LIGHTHOUSE_BOX.height };
const DOME: Box = { x: OBSERVATORY.x - 32, y: OBSERVATORY.y - OBSERVATORY.z - 56, width: 64, height: 66 };
/** Room round a star for its light (world px): a manifesto's halo, and a free star's cross. */
const HALO_ROOM = 21, CROSS_ROOM = 5;

/**
 * Moves every link over its structure for this camera (`origin`: the canvas's corner in the stage).
 * `measure`: read the links' and labels' sizes again (a fit, a language, the webfont); a camera step
 * reuses them, so a pan never forces a layout. `buttons`: the page's own over the stage (CSS px on it).
 */
export function placeMarks(marks: Mark[], camera: Camera, origin: Point, stage: Size, buttons: readonly Box[], measure = false): void {
  // Sizes first (one layout), then the writes. (A house's name without a place has no size: HarbourHub.astro.)
  if (measure) for (const mark of marks) if (mark.lot) mark.link.setAttribute("data-named", "");
  for (const mark of marks) {
    if (!measure && mark.size) continue;
    const label = mark.link.querySelector<HTMLElement>(".label");
    mark.size = { link: mark.link.offsetWidth, label: label?.offsetWidth ?? 0, height: label?.offsetHeight ?? 0 };
  }
  const onStage = (b: Box): Box => ({ ...worldToClient(camera, origin, b), width: b.width * camera.unit, height: b.height * camera.unit });
  const round = (p: Point, r: number): Box => ({ x: p.x - r, y: p.y - r, width: r * 2, height: r * 2 });
  /** What the houses' names keep clear of: the lighthouse, the stars and their names, the page's buttons, and each other. */
  const taken: Box[] = [...buttons, onStage(TOWER)];
  for (const star of STARS) {
    const named = marks.some((mark) => mark.star === star);
    taken.push(round(worldToClient(camera, origin, star), named ? Math.max(STAR_CLEAR, HALO_ROOM * camera.unit) : CROSS_ROOM * camera.unit));
  }
  const stageWidth = stage.width;
  /** Where a link's middle is, and how large it is: on a star or a boat its square, a house's as large as the house. */
  const targets = marks.map((mark) => {
    if (!mark.lot) return { p: worldToClient(camera, origin, mark.anchor), link: mark.size!.link, tall: mark.size!.link };
    const house = onStage(mark.seen ?? lotBox(mark.lot));
    // (Even: its corner is on a whole px, and its label's letters with it.)
    const [link, tall] = [house.width, house.height].map((size) => Math.max(TARGET, Math.round(size / 2) * 2));
    mark.link.style.setProperty("--w", `${link}px`);
    mark.link.style.setProperty("--h", `${tall}px`);
    return { p: { x: house.x + house.width / 2, y: house.y + house.height / 2 }, link, tall };
  });
  marks.forEach((mark, i) => {
    const { p, link, tall } = targets[i];
    mark.link.style.setProperty("--x", `${Math.round(p.x)}px`);
    mark.link.style.setProperty("--y", `${Math.round(p.y)}px`);
    // The label on whichever side has room; on a stage too narrow for either, moved in until it is whole
    // (never past the stage's edge), and lowered where it would lie over its own star or another one.
    const { label } = mark.size!;
    const right = stageWidth - LABEL_MARGIN - (p.x + link / 2 + LABEL_GAP), left = p.x - link / 2 - LABEL_GAP - LABEL_MARGIN;
    const preferLeft = p.x > stageWidth * 0.62;
    const side = label <= (preferLeft ? left : right) ? (preferLeft ? "left" : "right") : label <= (preferLeft ? right : left) ? (preferLeft ? "right" : "left") : left > right ? "left" : "right";
    const room = side === "left" ? left : right;
    const nudge = room >= label ? 0 : Math.round(side === "left" ? label - room : room - label);
    if (mark.link.dataset.side !== side) mark.link.dataset.side = side;
    mark.link.style.setProperty("--nudge", `${nudge}px`);
    const start = (side === "left" ? p.x - link / 2 - LABEL_GAP - label : p.x + link / 2 + LABEL_GAP) + nudge;
    let drop = 0;
    for (const other of marks) {
      if (!other.star) continue;
      const q = worldToClient(camera, origin, other.anchor);
      const over = q.x > start - STAR_CLEAR && q.x < start + label + STAR_CLEAR && Math.abs(q.y - p.y) < STAR_CLEAR + LABEL_HALF;
      if (over) drop = Math.max(drop, Math.ceil(q.y - p.y + STAR_CLEAR + LABEL_HALF));
    }
    mark.link.style.setProperty("--drop", `${drop}px`);
    // Off the stage either way (a house below a short landscape view, say): not a target.
    const visible = p.x > -link / 2 && p.y > -tall / 2 && p.x < stageWidth + link / 2 && p.y < stage.height + tall / 2;
    mark.link.toggleAttribute("data-off", !visible);
    if (mark.star) taken.push({ x: start, y: p.y + drop - LABEL_HALF, width: label, height: LABEL_HALF * 2 });
  });
  // The houses' names, once the rest has its place.
  const houses = marks.flatMap((mark, i) => (mark.lot ? [{ mark, ...targets[i] }] : []));
  // (With its target, which on a small screen is wider than the house.)
  const bodies = houses.map(({ mark, p, link, tall }) => around(onStage(lotBox(mark.lot!)), { x: p.x - link / 2, y: p.y - tall / 2, width: link, height: tall }));
  houses.forEach(({ mark, p, link, tall }, i) => {
    const { label, height } = mark.size!;
    const inView = p.x >= 0 && p.x <= stageWidth && p.y >= 0 && p.y <= stage.height;
    const place = inView ? placeName(bodies[i], { width: label, height }, stage, taken, [onStage(DOME), ...bodies]) : null;
    mark.link.toggleAttribute("data-named", place !== null);
    if (!place) return;
    const x = Math.round(place.x), y = Math.round(place.y);
    taken.push({ x, y, width: label, height });
    // (From the link's own corner.)
    mark.link.style.setProperty("--name-x", `${x - Math.round(p.x) + link / 2}px`);
    mark.link.style.setProperty("--name-y", `${y - Math.round(p.y) + tall / 2}px`);
  });
}

/** CSS px between a mark and its label (HarbourHub.astro), and kept clear of the stage's edges. */
const LABEL_GAP = 2;
const LABEL_MARGIN = 6;
/** Half a label's height, and the room kept round a star's middle for its light (CSS px). */
const LABEL_HALF = 13;
const STAR_CLEAR = 16;

export function setLit(mark: Mark, lit: boolean): void {
  if (mark.lit === lit) return;
  mark.lit = lit;
  mark.link.toggleAttribute("data-lit", lit);
}
