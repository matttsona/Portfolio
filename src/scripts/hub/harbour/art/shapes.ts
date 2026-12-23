// Iso building blocks shared by the painters: a box's corners and faces, a gable roof, and a way to
// place a mark on a wall so it follows the wall's 2:1 run exactly as the wall's own pixels do.

import type { Point } from "../iso";

/**
 * A box standing on the ground: its back corner at (x, y) on the ground plane, extents `a` (down-right)
 * and `b` (down-left) in ground units, lifted `z` and `h` tall. Extents are even, so every corner is a
 * whole pixel.
 */
export interface IsoBox {
  x: number;
  y: number;
  z: number;
  a: number;
  b: number;
  h: number;
}

export interface BoxCorners {
  /** Ground corners at the box's base: back, right, front, left. */
  back: Point;
  right: Point;
  front: Point;
  left: Point;
  /** The same lifted by the box's height. */
  backTop: Point;
  rightTop: Point;
  frontTop: Point;
  leftTop: Point;
}

const up = (p: Point, h: number): Point => ({ x: p.x, y: p.y - h });

export function corners(box: IsoBox): BoxCorners {
  const back = { x: box.x, y: box.y - box.z };
  const right = { x: back.x + box.a, y: back.y + box.a / 2 };
  const left = { x: back.x - box.b, y: back.y + box.b / 2 };
  const front = { x: back.x + box.a - box.b, y: back.y + (box.a + box.b) / 2 };
  return { back, right, front, left, backTop: up(back, box.h), rightTop: up(right, box.h), frontTop: up(front, box.h), leftTop: up(left, box.h) };
}

/** The wall facing +b (down-left, towards the moon): from the left corner to the front corner. */
export function leftWall(c: BoxCorners): Point[] {
  return [c.left, c.front, c.frontTop, c.leftTop];
}

/** The wall facing +a (down-right, in shadow): from the front corner to the right corner. */
export function rightWall(c: BoxCorners): Point[] {
  return [c.front, c.right, c.rightTop, c.frontTop];
}

export function topFace(c: BoxCorners): Point[] {
  return [c.backTop, c.rightTop, c.frontTop, c.leftTop];
}

export interface Roof {
  /** The slope seen from the front (lit when it faces +b). */
  front: Point[];
  /** The slope behind the ridge (seen only as a sliver, if at all). */
  back: Point[];
  /** The gable's triangle over the wall at the ridge's front end. */
  gable: Point[];
  /** Which way the front slope faces. */
  facing: "a" | "b";
  ridge: [Point, Point];
}

/**
 * A gable roof over a box, `rise` pixels from the eaves to the ridge, overhanging the walls by
 * `eave` ground units on the slopes' sides.
 */
export function gableRoof(c: BoxCorners, ridge: "a" | "b", rise: number, eave = 1): Roof {
  const mid = (p: Point, q: Point): Point => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 - rise });
  if (ridge === "a") {
    // Ridge runs down-right; slopes face +b (front, lit) and −b (back); the gable is on the +a wall.
    const r0 = mid(c.backTop, c.leftTop), r1 = mid(c.rightTop, c.frontTop);
    const out = (p: Point, s: number): Point => ({ x: p.x - eave * s, y: p.y + (eave * s) / 2 });
    return {
      front: [out(c.leftTop, 1), out(c.frontTop, 1), r1, r0],
      back: [out(c.backTop, -1), out(c.rightTop, -1), r1, r0],
      gable: [c.frontTop, c.rightTop, r1],
      facing: "b",
      ridge: [r0, r1],
    };
  }
  // Ridge runs down-left; slopes face +a (front, in shadow) and −a (back); the gable is on the +b wall.
  const r0 = mid(c.backTop, c.rightTop), r1 = mid(c.leftTop, c.frontTop);
  const out = (p: Point, s: number): Point => ({ x: p.x + eave * s, y: p.y + (eave * s) / 2 });
  return {
    front: [out(c.rightTop, 1), out(c.frontTop, 1), r1, r0],
    back: [out(c.backTop, -1), out(c.leftTop, -1), r1, r0],
    gable: [c.leftTop, c.frontTop, r1],
    facing: "a",
    ridge: [r0, r1],
  };
}

/**
 * The pixel row of a wall's foot under column x, for a wall running from `from` (its left end) with
 * slope `dir` (+1: down to the right, the +b wall; −1: up to the right, the +a wall). It is the same
 * pixel-centre rule the fill uses, so a mark placed `v` rows above it sits on the wall's own steps.
 */
export function wallFoot(from: Point, dir: 1 | -1, x: number): number {
  const yEdge = from.y + (dir * (x + 0.5 - from.x)) / 2;
  return Math.ceil(yEdge - 0.5) - 1;
}
