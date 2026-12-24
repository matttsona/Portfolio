// The index changes view: the lessons are the same, and are seen to be. Each mark of the map leaves from its lesson's
// number in the list and goes to its place, in the order of the list; the rows dither out under them, and the names and
// the links come last. To the list, the reverse: every mark goes back to its number.
//
// One view lies over the other meanwhile: the list, the paper over it (paper-cover.ts), and the map, which has no ground
// of its own. The one that is there to stay has its place in the page from the start.
import { gsap } from "gsap";
import { PaperCover } from "../../paper-cover";
import { cssEaseOut } from "../../manifest/motion";

/** Seconds: a mark on its way; how much later the last one leaves; the rows going, and coming. */
const FLIGHT = 0.62, SPREAD = 0.26, GOING = 0.34, COMING = 0.5;
/** Seconds: the names and the links come once the marks are nearly there (CourseMap.astro), or go first of all. */
const SETTLED = 0.5, CLEARED = 0.12;
/** The dithered band, as a share of the height of what is covered. */
const BAND = 0.6;
/** px: how far out of the stage a mark waits, when its row is out of it. */
const OUTSIDE = 24;

interface Point {
  x: number;
  y: number;
}
export interface ViewChange {
  /** Where a mark is now, on its way to or from its place on the map, and how much of it is there. */
  at(id: string, place: Point): Point & { there: number };
  /** The one to stay is `to`. `shown` puts it in the page and lays it out. */
  start(to: "list" | "map", shown: () => void): void;
  /** At once where it was going. */
  finish(): void;
}

export function createViewChange(parts: { root: HTMLElement; list: HTMLElement; map: HTMLElement; stage: HTMLElement }, draw: () => void): ViewChange {
  const { root, list, map, stage } = parts;
  let from = new Map<string, Point & { late: number }>(), gone = 0, arriving = true, end: (() => void) | null = null;

  /** The number of each lesson in the list, seen from the stage. */
  function numbers(): typeof from {
    // (The marks are counted from inside its border.)
    const box = stage.getBoundingClientRect(), corner = { x: box.left + stage.clientLeft, y: box.top + stage.clientTop }, all: [string, Point][] = [];
    for (const row of list.querySelectorAll<HTMLElement>("[data-row]:not([hidden])")) {
      const at = row.querySelector(".n")!.getBoundingClientRect();
      const y = at.top + at.height / 2 - corner.y;
      all.push([row.dataset.row!, { x: at.left + at.width / 2 - corner.x, y: Math.max(-OUTSIDE, Math.min(box.height + OUTSIDE, y)) }]);
    }
    return new Map(all.map(([id, point]) => [id, { ...point, late: Math.max(0, Math.min(1, point.y / box.height)) }]));
  }
  /** Out of the page's flow, exactly where it is: the other takes its place there. */
  function lift(view: HTMLElement): () => void {
    const { offsetTop: top, offsetLeft: left, offsetWidth: width } = view;
    Object.assign(view.style, { position: "absolute", top: `${top}px`, left: `${left}px`, width: `${width}px` });
    view.inert = true;
    return () => {
      Object.assign(view.style, { position: "", top: "", left: "", width: "" });
      view.inert = false;
    };
  }

  return {
    at(id, place) {
      if (!end) return { ...place, there: 1 };
      const start = from.get(id), way = cssEaseOut()(Math.max(0, Math.min(1, (gone - (start?.late ?? 0) * SPREAD) / FLIGHT))), p = arriving ? way : 1 - way;
      // (Left out by a filter: it has no row, and comes and goes where it is.)
      if (!start) return { ...place, there: p };
      return { x: start.x + (place.x - start.x) * p, y: start.y + (place.y - start.y) * p, there: Math.min(1, p / 0.3) };
    },
    start(to, shown) {
      arriving = to === "map";
      const drop = lift(arriving ? list : map);
      const scroller = root.closest("[data-page-scroller]") ?? document.documentElement, cover = new PaperCover("view-cover"), sheet = { phase: arriving ? 0 : 1 };
      const lay = () => {
        const page = scroller.getBoundingClientRect(), box = list.getBoundingClientRect();
        const top = Math.max(page.top, box.top), bottom = Math.max(top, Math.min(page.bottom, box.bottom));
        cover.sweep({ left: box.left - 1, right: box.right + 1, top, bottom }, sheet.phase, -1, (bottom - top) * BAND);
      };
      const timeline = gsap.timeline({ paused: true, onUpdate: draw });
      end = () => {
        end = null;
        timeline.kill();
        cover.element.remove();
        drop();
        (arriving ? list : map).hidden = true;
        root.removeAttribute("data-changing");
        draw();
      };
      root.dataset.changing = to;
      gone = 0;
      shown();
      from = numbers();
      root.insertBefore(cover.element, map);
      const time = { gone };
      timeline.to(time, { gone: FLIGHT + SPREAD, duration: FLIGHT + SPREAD, ease: "none", onUpdate: () => void (gone = time.gone) }, arriving ? 0 : CLEARED);
      timeline.to(sheet, { phase: arriving ? 1 : 2, duration: arriving ? GOING : COMING, ease: arriving ? "power1.in" : "power1.out", onUpdate: lay }, arriving ? 0 : CLEARED + 0.1);
      // (Nothing of the list shows any more.)
      if (arriving) timeline.add(() => {
        list.hidden = true;
        cover.element.remove();
      }, GOING);
      if (arriving) timeline.to({}, { duration: SETTLED });
      timeline.add(() => end?.());
      lay();
      draw();
      timeline.play();
    },
    finish: () => end?.(),
  };
}
