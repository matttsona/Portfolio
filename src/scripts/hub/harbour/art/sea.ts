// The sea's texture: short wave strokes on the dark water, in tiles that repeat seamlessly, and eight
// frames of a loop in which each stroke comes and goes and drifts a pixel. The sea recedes to a real
// horizon: by its distance below the horizon it is cut into bands whose strokes grow shorter, closer
// together and denser towards the far edge (the water foreshortened and hazed by distance), down to the
// long, sparse strokes with their crests in front. One more look is the bright water of the moon's path.
// The scene fills the water with them as patterns: nothing is drawn per pixel per frame.

import { HORIZON } from "../world";
import { random } from "./noise";
import { INK, PAPER } from "./raster";

export const SEA_TILE = { width: 256, height: 48 } as const;
export const SEA_FRAMES = 8;

interface Stroke {
  x: number;
  y: number;
  length: number;
  phase: number;
  crest: boolean;
}

/** Per look: strokes per row, their length, how many of the eight frames each shows, rows apart. */
const LOOK = [
  // The haze under the horizon: every row, dense and short.
  { perRow: 24, min: 2, max: 5, shown: 5, rowGap: 1, crests: 0 },
  // Far: still close-packed.
  { perRow: 16, min: 2, max: 5, shown: 5, rowGap: 2, crests: 0 },
  // The middle distance.
  { perRow: 12, min: 3, max: 6, shown: 5, rowGap: 3, crests: 0.2 },
  // Near.
  { perRow: 8, min: 3, max: 8, shown: 4, rowGap: 4, crests: 0.35 },
  // In front: long strokes, far apart, with crests.
  { perRow: 6, min: 4, max: 11, shown: 4, rowGap: 6, crests: 0.5 },
  // The moon's path: bright water.
  { perRow: 30, min: 3, max: 8, shown: 7, rowGap: 2, crests: 0.35 },
];

/** The sea's bands by distance below the horizon (world px): which look each takes. */
export const SEA_BANDS: { until: number; look: number }[] = [
  { until: HORIZON + 7, look: 0 },
  { until: HORIZON + 24, look: 1 },
  { until: HORIZON + 64, look: 2 },
  { until: HORIZON + 160, look: 3 },
  { until: Infinity, look: 4 },
];
/** The look of the moon's path. */
export const SEA_BRIGHT = 5;

/** tiles[look][frame]: PAPER and INK, SEA_TILE wide and high. */
export function paintSeaTiles(): Uint8Array[][] {
  const { width, height } = SEA_TILE;
  return LOOK.map((look, level) => {
    const rand = random(97 + level * 31);
    const strokes: Stroke[] = [];
    for (let y = 0; y < height; y += look.rowGap) {
      const offset = Math.floor(rand() * width);
      for (let k = 0; k < look.perRow; k++) {
        strokes.push({
          x: Math.floor(offset + (k + rand() * 0.7) * (width / look.perRow)) % width,
          y: y + (look.rowGap > 2 && rand() < 0.3 ? 1 : 0),
          length: look.min + Math.floor(rand() * (look.max - look.min + 1)),
          phase: Math.floor(rand() * SEA_FRAMES),
          crest: rand() < look.crests,
        });
      }
    }
    return Array.from({ length: SEA_FRAMES }, (_, frame) => {
      const tile = new Uint8Array(width * height).fill(PAPER);
      for (const s of strokes) {
        const t = (frame + s.phase) % SEA_FRAMES;
        if (t >= look.shown) continue;
        const drift = t >= look.shown / 2 ? 1 : 0;
        // A stroke swells to its length and shrinks again; a crest rides its middle.
        const grow = Math.min(t + 1, look.shown - t);
        const length = Math.max(1, Math.min(s.length, grow + 2));
        for (let i = 0; i < length; i++) tile[(s.y % height) * width + ((s.x + drift + i) % width)] = INK;
        if (s.crest && length >= 4 && s.y > 0) {
          const mid = s.x + drift + (length >> 1);
          tile[((s.y - 1) % height) * width + (mid % width)] = INK;
          tile[((s.y - 1) % height) * width + ((mid + 1) % width)] = INK;
        }
      }
      return tile;
    });
  });
}
