// The index changes view where the two have nothing to fly between them: the paper goes over the one, from the top down,
// and opens on the other. (Between the list and the map the marks fly: map/view-change.ts.)
import { gsap } from "gsap";
import { PaperCover } from "../paper-cover";

/** Seconds: the paper over the one, and off the other. */
const COVERS = 0.24, OPENS = 0.42;
/** The dithered band, as a share of the height of what is covered. */
const BAND = 0.6;

export interface ViewSweep {
  start(from: HTMLElement, to: HTMLElement, name: string, shown: () => void): void;
  /** At once where it was going. */
  finish(): void;
}

export function createViewSweep(root: HTMLElement): ViewSweep {
  let end: (() => void) | null = null;
  return {
    start(from, to, name, shown) {
      const scroller = root.closest("[data-page-scroller]") ?? document.documentElement, cover = new PaperCover("view-cover"), sheet = { phase: 0 };
      let now = from;
      const lay = () => {
        const page = scroller.getBoundingClientRect(), box = now.getBoundingClientRect();
        const top = Math.max(page.top, box.top), bottom = Math.max(top, Math.min(page.bottom, box.bottom));
        cover.sweep({ left: box.left - 1, right: box.right + 1, top, bottom }, sheet.phase, -1, (bottom - top) * BAND);
      };
      const turn = () => {
        if (now === to) return;
        now = to;
        from.hidden = true;
        shown();
      };
      const timeline = gsap.timeline({ paused: true });
      end = () => {
        end = null;
        timeline.kill();
        turn();
        cover.element.remove();
        root.removeAttribute("data-changing");
      };
      root.dataset.changing = name;
      root.append(cover.element);
      timeline.to(sheet, { phase: 1, duration: COVERS, ease: "power1.in", onUpdate: lay }).add(turn).to(sheet, { phase: 2, duration: OPENS, ease: "power1.out", onUpdate: lay }).add(() => end?.());
      lay();
      timeline.play();
    },
    finish: () => end?.(),
  };
}
