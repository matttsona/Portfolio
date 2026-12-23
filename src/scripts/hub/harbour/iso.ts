// The harbour's projection and camera (pure maths, no DOM). The world is drawn in classic 2:1 dimetric
// pixel art: a step along the ground axis +a moves 1 art pixel right and half a pixel down, a step along
// +b moves 1 pixel left and half a pixel down, and height z lifts a point straight up. The world is laid
// out in "screen-ground" coordinates (x, y): where a ground point at z = 0 lands in the world picture,
// in art pixels. The camera shows a window of that picture, each art pixel a whole number of device
// pixels on screen.

export interface Point {
  x: number;
  y: number;
}

/** A point on the ground plane, in ground units along the two iso axes. */
export interface Ground {
  a: number;
  b: number;
}

/** Where a ground point at height z lands in the world picture. */
export function groundToScreen(a: number, b: number, z = 0): Point {
  return { x: a - b, y: (a + b) / 2 - z };
}

/** The ground point at height z that lands on (x, y) in the world picture. */
export function screenToGround(x: number, y: number, z = 0): Ground {
  const g = y + z;
  return { a: g + x / 2, b: g - x / 2 };
}

export interface Size {
  width: number;
  height: number;
}

/** A rectangle in world pixels. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Device pixels per art pixel, a whole number, chosen from the stage in device pixels: the largest unit
 * whose view still holds the whole focus box across, so the town is as big as the stage allows. A stage
 * too short for `minRows` takes a smaller unit (the town is then as big as the stage's height allows),
 * and a stage bigger than the world a larger one, so the world covers it. On a retina screen the unit
 * may be a fraction of a CSS px (3 device px at DPR 2 is 1.5 CSS px, 1 device px is 0.5): the art is
 * really finer there, not only sharper.
 */
export function devicePixelsPerUnit(stage: Size, dpr: number, world: Size, focus: Box, minRows: number): number {
  const ratio = dpr > 0 ? dpr : 1;
  const physical = { width: stage.width * ratio, height: stage.height * ratio };
  let pixel = Math.max(1, Math.floor(physical.width / focus.width));
  while (pixel > 1 && physical.height / pixel < minRows) pixel--;
  while (physical.width / pixel > world.width || physical.height / pixel > world.height) pixel++;
  return pixel;
}

export interface Camera {
  /** World pixel at the view's top-left corner (whole pixels: the picture is copied, never resampled). */
  x: number;
  y: number;
  /** Art pixels the view holds. */
  cols: number;
  rows: number;
  /** CSS px per art pixel. */
  unit: number;
  /** Device pixels per art pixel. */
  pixel: number;
}

/** How the camera frames the world: what it must hold, and where the horizon sits in it. */
export interface Framing {
  /** What every view holds across (a narrower one pans), and the top it keeps when it is short. */
  focus: Box;
  /** The fewest rows a view may hold before its unit goes finer. */
  minRows: number;
  /** The world row of the horizon, and the share of the view's height above it (the sky). */
  horizon: number;
  sky: number;
}

/**
 * The camera for a stage: its unit, its size in art pixels, and its place. Across, it is centred on the
 * focus box. Down, the horizon sits at the framing's sky share of the view, so the sky keeps its room
 * above the town on any stage; a view shorter than `minRows` keeps the focus box's top (the stars) and
 * lets the sea in front go.
 */
export function fitCamera(stage: Size, dpr: number, world: Size, framing: Framing): Camera {
  const { focus, minRows, horizon, sky } = framing;
  const ratio = dpr > 0 ? dpr : 1;
  const pixel = devicePixelsPerUnit(stage, ratio, world, focus, minRows);
  const cols = Math.min(world.width, Math.ceil((stage.width * ratio) / pixel));
  const rows = Math.min(world.height, Math.ceil((stage.height * ratio) / pixel));
  // The rows the stage really shows (the canvas may run a fraction of a pixel past it).
  const shown = (stage.height * ratio) / pixel;
  let top = horizon - Math.round(shown * sky);
  if (shown < minRows) top = Math.min(top, focus.y);
  return {
    x: clampWhole(focus.x + focus.width / 2 - cols / 2, 0, world.width - cols),
    y: clampWhole(top, 0, world.height - rows),
    cols,
    rows,
    unit: pixel / ratio,
    pixel,
  };
}

/** The horizontal range the camera may pan over: none when the focus box fits the view. */
export function panRange(camera: Camera, world: Size, focus: Box, margin: number): { min: number; max: number } {
  if (camera.cols >= focus.width) return { min: camera.x, max: camera.x };
  const min = Math.max(0, Math.round(focus.x - margin));
  const max = Math.min(world.width - camera.cols, Math.round(focus.x + focus.width + margin - camera.cols));
  return { min: Math.min(min, max), max: Math.max(min, max) };
}

/** A world point from a point on the page, given the canvas's top-left corner on the page. */
export function clientToWorld(camera: Camera, origin: Point, client: Point): Point {
  return { x: camera.x + (client.x - origin.x) / camera.unit, y: camera.y + (client.y - origin.y) / camera.unit };
}

/** A point on the page from a world point, given the canvas's top-left corner on the page. */
export function worldToClient(camera: Camera, origin: Point, world: Point): Point {
  return { x: origin.x + (world.x - camera.x) * camera.unit, y: origin.y + (world.y - camera.y) * camera.unit };
}

/** The canvas's corner in the stage (CSS px), on whole device pixels: the stage may start a fraction of one into the page. */
export function canvasCorner(rect: { left: number; top: number }, dpr: number): Point {
  return {
    x: (Math.round(rect.left * dpr) - rect.left * dpr) / dpr,
    y: (Math.round(rect.top * dpr) - rect.top * dpr) / dpr,
  };
}

function clampWhole(value: number, min: number, max: number): number {
  return Math.round(Math.max(min, Math.min(max, value)));
}
