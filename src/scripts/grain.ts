// The page's grain (global.css, --grain) for a canvas that stands in for the page: the intro's cover.

/** The tile, ready to draw; null if there is none to read. */
export async function loadGrain(): Promise<HTMLImageElement | null> {
  const source = /url\(["']?(data:[^"')]+)/.exec(getComputedStyle(document.documentElement).getPropertyValue("--grain"))?.[1];
  if (!source) return null;
  const image = new Image();
  image.src = source;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

/**
 * Prints the grain on the whole of a canvas, on the page's own pixels: `unit` is a canvas pixel in CSS px,
 * `left` and `top` the canvas's corner in the viewport.
 */
export function paintGrain(pen: CanvasRenderingContext2D, grain: HTMLImageElement | null, unit: number, left: number, top: number): void {
  const pattern = grain && pen.createPattern(grain, "repeat");
  if (!pattern) return;
  pen.save();
  pen.imageSmoothingEnabled = false;
  pattern.setTransform(new DOMMatrix([1 / unit, 0, 0, 1 / unit, -left / unit, -top / unit]));
  pen.fillStyle = pattern;
  pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height);
  pen.restore();
}

/** Bare paper with its grain, `width` × `height` canvas px, to stand at (left, top) in the viewport (CSS px; `unit`, as above). */
export function grainedPaper(paper: string, grain: HTMLImageElement | null, unit: number, left: number, top: number, width: number, height: number): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement("canvas"), { width, height }), pen = canvas.getContext("2d")!;
  pen.fillStyle = paper;
  pen.fillRect(0, 0, width, height);
  paintGrain(pen, grain, unit, left, top);
  return canvas;
}
