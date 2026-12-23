// Where everything of the open sea goes (/404): pure maths, in art pixels from the stage's corner. The words
// are the page's, laid out by its styles; the picture is fitted round them, so that whatever their size they
// have the sky to themselves and the digits never touch them.

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Place {
  cols: number;
  rows: number;
  /** CSS px per art px. */
  unit: number;
  /** The horizon's row. */
  horizon: number;
  /** The room of the heading and the link. */
  words: Rect;
  /** The digits' box: `foot`, the row of the water they float on; `height` is 0 where there is no room for them. */
  digits: { left: number; foot: number; width: number; height: number };
  /** The far lighthouse: its middle column, and how many of the harbour's pixels make one of its. */
  tower: { x: number; shrink: number };
  moon: { x: number; y: number; r: number } | null;
}

/** The digits' proportions, in shares of their height: a digit's width, the water between two, how deep they sit. */
export const DIGIT = { width: 0.74, gap: 0.17, sunk: 0.1 } as const;
/** All three of them. */
const WIDE = DIGIT.width * 3 + DIGIT.gap * 2;
/** The share of the stage above the horizon, as in the harbour; with the words in the sky, up to `most`. */
const SKY = { least: 0.38, most: 0.62 } as const;
/** The digits' height, at most, as a share of the stage's: a wide stage, and a short one, where they stand beside the words. */
const TALL = { under: 0.55, beside: 0.72 } as const;
/** The water under the digits keeps this share of the stage, for what it mirrors. */
const FRONT = 0.16;
/** CSS px: round the words, the edges, the tower's height and half its width, the moon. */
const GAP = 14, EDGE = 16, TOWER = { height: 38, half: 10 }, MOON = { r: 13, edge: 58, top: 46 } as const;

/** `stage` and the boxes in CSS px, from the stage's corner. */
export function placeAll(stage: { cols: number; rows: number; unit: number }, words: Rect, pause: Rect | null): Place {
  const { cols, rows, unit } = stage, px = (css: number) => css / unit;
  const width = cols * unit, height = rows * unit;

  // The horizon: under the words, and under them the lighthouse stands. Where there is no height for that, beside them.
  const under = words.bottom + GAP / 2 + TOWER.height;
  const stands = under <= height * SKY.most;
  const horizon = Math.max(height * SKY.least, stands ? under : words.bottom + GAP / 2);
  const towerX = stands ? words.left + TOWER.half * 2 : words.right + GAP + TOWER.half;

  // The digits: under the words, or beside them, whichever makes them larger.
  const footMost = height * (1 - FRONT);
  const fit = (left: number, right: number, top: number, most: number, lowest = footMost) => {
    const high = Math.max(0, Math.min((right - left) / WIDE, (lowest - top) / (1 - DIGIT.sunk + 0.04), height * most));
    return { left, right, top, high, lowest };
  };
  let below = fit(EDGE, width - EDGE, words.bottom + GAP, TALL.under);
  // (On a short stage the water's edge is as low as the pause button: they stay above it, if they are as wide.)
  if (pause && (width + below.high * WIDE) / 2 > pause.left - GAP) below = fit(EDGE, width - EDGE, words.bottom + GAP, TALL.under, Math.min(footMost, pause.top - GAP));
  const beside = fit(words.right + GAP * 2 + (stands ? 0 : TOWER.half * 2), pause ? pause.left - EDGE : width - EDGE, GAP, TALL.beside);
  const { left, right, top, high, lowest } = beside.high > below.high ? beside : below;
  // They stand across the horizon when they can, never so far in front that the water under them is lost.
  const least = Math.max(top + high * (1 - DIGIT.sunk + 0.04), horizon + (height - horizon) * 0.3);
  const foot = Math.min(lowest, Math.max(least, horizon + high * 0.74));
  const wide = high * WIDE;

  const r = MOON.r, moon = { x: width - MOON.edge, y: MOON.top };
  const free = moon.x - r * 2.8 > words.right && moon.y + r * 3 < horizon && (beside.high <= below.high || moon.x - r * 2 > left + wide);
  return {
    cols, rows, unit,
    horizon: Math.round(px(horizon)),
    words: { left: px(words.left), top: px(words.top), right: px(words.right), bottom: px(words.bottom) },
    digits: { left: Math.round(px(left + (right - left - wide) / 2)), foot: Math.round(px(foot)), width: Math.round(px(wide)), height: Math.round(px(high)) },
    tower: { x: Math.round(px(towerX)), shrink: Math.max(1, Math.round(3 * unit)) },
    moon: free ? { x: Math.round(px(moon.x)), y: Math.round(px(moon.y)), r: Math.round(px(r)) } : null,
  };
}
