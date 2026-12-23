// Ordered dithering for the harbour's 1-bit art: an 8 × 8 Bayer matrix gives 65 levels of "how many
// pixels of a patch are ink", always the same pixels for the same place, so a level reads as a texture
// and two levels side by side keep a clean border. The painters use it per pixel; the scene fills
// shapes with cached pattern tiles (one per level and colour), so nothing dithers per pixel per frame.

/** The classic 8 × 8 Bayer index matrix (0–63). */
const BAYER8 = (() => {
  const m = [0, 2, 3, 1];
  let size = 2;
  let grid = [0, 2, 3, 1];
  while (size < 8) {
    const next = new Array<number>(size * 2 * size * 2);
    for (let y = 0; y < size * 2; y++) {
      for (let x = 0; x < size * 2; x++) {
        const base = grid[(y % size) * size + (x % size)];
        const quadrant = m[(y >= size ? 2 : 0) + (x >= size ? 1 : 0)];
        next[y * size * 2 + x] = base * 4 + quadrant;
      }
    }
    grid = next;
    size *= 2;
  }
  return Uint8Array.from(grid);
})();

/** The matrix value at a pixel, 0–63. */
export function bayer(x: number, y: number): number {
  return BAYER8[(y & 7) * 8 + (x & 7)];
}

/** True when a patch at `level` (0 = none, 1 = all) has ink at this pixel. */
export function dithered(x: number, y: number, level: number): boolean {
  return bayer(x, y) < level * 64;
}

/** Levels the scene's patterns are cut at: sixteenths, so a fill at any level reuses a cached tile. */
export const PATTERN_STEPS = 16;

export function quantise(level: number): number {
  return Math.max(0, Math.min(PATTERN_STEPS, Math.round(level * PATTERN_STEPS)));
}

/** The 8 × 8 tile of a level as a 0/1 mask (row-major). */
export function levelMask(step: number): Uint8Array {
  const mask = new Uint8Array(64);
  for (let i = 0; i < 64; i++) mask[i] = BAYER8[i] < (step / PATTERN_STEPS) * 64 ? 1 : 0;
  return mask;
}

type Tile = HTMLCanvasElement | OffscreenCanvas;

/**
 * Pattern tiles by level and colour, made on first use with the context given: transparent where the
 * level has no ink, so a fill only adds pixels. Dropped as a whole when the theme changes.
 */
export class PatternCache {
  private readonly patterns = new Map<string, CanvasPattern>();

  constructor(
    private readonly context: CanvasRenderingContext2D,
    private readonly makeTile: (width: number, height: number) => Tile,
  ) {}

  /** The tile of a level in a colour. */
  get(level: number, colour: string): CanvasPattern | null {
    const step = quantise(level);
    if (step === 0) return null;
    const key = `${step}|${colour}`;
    let pattern = this.patterns.get(key);
    if (!pattern) {
      const tile = this.makeTile(8, 8);
      const pen = tile.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
      if (!pen) return null;
      pen.fillStyle = colour;
      const mask = levelMask(step);
      for (let i = 0; i < 64; i++) if (mask[i]) pen.fillRect(i % 8, (i / 8) | 0, 1, 1);
      pattern = this.context.createPattern(tile, "repeat") ?? undefined;
      if (!pattern) return null;
      this.patterns.set(key, pattern);
    }
    return pattern;
  }

  clear(): void {
    this.patterns.clear();
  }
}
