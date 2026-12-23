// The page under the About panel dithers out along the panel's front (renewal spec §2, Decision 3).
// Left of the front the page is gone; over a band past the front it comes back cell by cell; past the band
// it is whole. It knows nothing of the page, so it works on every route.
//
// How: paper (paper-cover.ts) inside the panel's stacking context, under its surface. It is above main and
// below the navbar (whose rules already follow the front), so it only covers the page content. Over the
// harbour the front is the panel's own; over a page of text it runs on to the viewport's right edge, and
// the page is gone (about-panel.ts, hidePage).
import { PaperCover } from "./paper-cover";

/** The band where the page comes back, in CSS px. */
export const DITHER_BAND = 120;

export interface DitherShape {
  /** The viewport row where the front crosses `px` (default 0, the top). */
  y?: number;
  /** How far the front moves right per pixel down (negative: it leans back toward the bottom). */
  slope?: number;
  /** The band's width, up to DITHER_BAND: narrower while the front leaves the panel's left edge. */
  band?: number;
}

let cover: PaperCover | null = null;

/**
 * Hides the page behind the panel's front: `px` is the front's viewport x at row `shape.y`.
 * null takes the layer away.
 */
export function setDitherFront(px: number | null, shape: DitherShape = {}): void {
  if (px === null) {
    if (cover) cover.element.style.display = "none";
    return;
  }
  const host = document.querySelector<HTMLElement>(".about-panel");
  if (!host) return;
  cover ??= new PaperCover("about-dither");
  // First child: under the surface, the edge and the top rule.
  if (cover.element.parentElement !== host) host.prepend(cover.element);
  cover.element.style.display = "";
  const { y = 0, slope = 0, band = DITHER_BAND } = shape;
  const height = window.innerHeight;
  // The front over the whole viewport height.
  const top = px - slope * y;
  const bottom = top + slope * height;
  // (Behind the front: from just off the viewport's left edge.)
  cover.lay(band, (from, to) => {
    const back = from === -Infinity;
    return [[back ? -8 : top + from, 0], [top + to, 0], [bottom + to, height], [back ? -8 : bottom + from, height]];
  });
}
