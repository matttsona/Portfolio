// Rail marks, owned by scroll-rail.ts: a tick on the track for every chapter of the reading page, and
// a readout attached to the left of the thumb: "07 / 19" (current chapter / total). "Current" is the
// TOC's rule (toc-tracker.ts), so the two never disagree, and a tick sits where the thumb's reading
// line (READ_LINE of its height) is when its chapter becomes current: a tick turns to ink exactly as
// that line reaches it. On scroll the readout shows only where its box clears the text (the reading
// page's lane); while the rail is hovered or the thumb dragged it always shows. All of it is decorative
// (the rail is aria-hidden); with a mouse, pointing at a tick names it and a click jumps there. A page
// without chapters (the story, which scrolls only on a short screen) gets no ticks and no readout.
import { offsetOf } from "./jump";
import { currentSection, READ_LINE } from "./toc-tracker";

/** A mouse this close (px) to a tick points at it. */
const TICK_REACH = 4;
/** The readout stays this long (ms) after the last scroll, hover or drag. */
const LINGER = 1200;
/** Space (px) the readout keeps above the back-to-top button, which sits in the rail's bottom-left corner. */
const BUTTON_GAP = 8;

export interface RailGeometry {
  /** Scroll range of the scroller. */
  readonly max: number;
  /** Rail length, thumb height and the distance the thumb travels (px). */
  readonly length: number;
  readonly height: number;
  readonly travel: number;
}

export interface RailMarks {
  /** Measures the sections and places the ticks: after any layout change (resize, fonts, language). */
  layout(geometry: RailGeometry): void;
  /**
   * Passed ticks and the readout for this scroll position and thumb offset. During a jump `heading` is where
   * it goes: the readout says that chapter from the start, instead of counting through those on the way.
   */
  render(scrollTop: number, thumbY: number, geometry: RailGeometry, heading?: number): void;
  /** The page scrolled: the readout shows, and fades LINGER ms after the last call. */
  wake(): void;
  /** While the rail is hovered or dragged the readout stays. */
  hold(on: boolean): void;
  /** The mouse is at `y` on the rail (null: it left). Returns the section of the tick it points at. */
  point(y: number | null): HTMLElement | undefined;
  /** Where a click on a section's tick goes. */
  offsetOf(section: HTMLElement): number;
  destroy(): void;
}

interface Mark {
  readonly section: HTMLElement;
  readonly tick: HTMLElement;
  /** Scroll offset at which the section's top meets the scroller's top: a click on the tick jumps there. */
  offset: number;
  /** Tick position on the rail, in whole pixels (it is a 1px line). */
  y: number;
}

const two = (n: number) => String(n).padStart(2, "0");
const hasBox = (el: Element) => el.getClientRects().length > 0;

/** What a reader sees in the first of `candidates` with a box: both languages are in the DOM, only the one on screen has a box. */
function shownText(candidates: Iterable<Element>): string {
  for (const el of candidates) {
    if (!hasBox(el)) continue;
    const local = Array.from(el.querySelectorAll("[data-locale]")).find(hasBox) ?? el;
    return (local.textContent ?? "").replace(/\s+/g, " ").trim();
  }
  return "";
}

export function createRailMarks(rail: HTMLElement, scroller: HTMLElement): RailMarks {
  const sections = Array.from(scroller.querySelectorAll<HTMLElement>("section[data-chapter-n]"));
  const total = two(sections.length);

  const ticks = document.createElement("div");
  ticks.className = "scroll-rail__ticks";
  const marks: Mark[] = sections.map((section, i) => {
    const tick = document.createElement("div");
    tick.className = "scroll-rail__tick";
    tick.dataset.n = section.dataset.chapterN ?? String(i + 1);
    // An unwritten chapter (Wetware) keeps its place on the rail, dimmer.
    if (section.dataset.written === "false") tick.dataset.pending = "";
    ticks.append(tick);
    return { section, tick, offset: 0, y: 0 };
  });
  const readout = document.createElement("div");
  readout.className = "scroll-rail__readout";
  rail.append(ticks, readout);

  /** A chapter's title (or "in preparation"), in the language on screen. */
  const nameOf = (section: HTMLElement) => shownText(section.querySelectorAll(":scope > h2, :scope > .pending"));
  /** "07 / 19", or "07 · Title" for a pointed tick (-1, before the first chapter, is "00"). */
  const label = (index: number, pointed: boolean) => {
    const section = sections[Math.max(0, index)];
    if (!section) return "";
    return pointed ? `${two(index + 1)} · ${nameOf(section)}` : `${two(index + 1)} / ${total}`;
  };

  const button = scroller.querySelector<HTMLElement>("[data-back-to-top]");
  let viewHeight = 0;
  let half = 0;
  /** Lowest point (rail coordinates) the readout may reach: above the back-to-top button. */
  let floor = 0;
  /** The counter's box clears the text (layout()): only then does it show on scroll. */
  let clear = false;
  let current = -2;
  let pointed: Mark | undefined;
  let shown = "";
  let text = "";
  let readoutY = NaN;
  let held = false;
  let lingering = false;
  let visible = false;
  let timer = 0;

  const sync = () => {
    const on = (held || (lingering && clear)) && text !== "";
    if (on === visible) return;
    visible = on;
    rail.toggleAttribute("data-readout", on);
  };
  const wake = () => {
    lingering = true;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      lingering = false;
      sync();
    }, LINGER);
    sync();
  };

  return {
    layout(geometry) {
      const view = scroller.getBoundingClientRect();
      viewHeight = view.height;
      for (const mark of marks) mark.offset = mark.section.getBoundingClientRect().top - view.top + scroller.scrollTop;
      half = readout.offsetHeight / 2;
      const railBox = rail.getBoundingClientRect();
      const corner = button?.getBoundingClientRect();
      // The button may sit below the rail's end (a phone's band under the scroller).
      floor = Math.min(geometry.length - 1, corner?.height ? corner.top - railBox.top - BUTTON_GAP : Infinity);
      // The counter at its widest (tabular figures), against the content edge of the scroller's
      // children: their right padding is the lane beside the text. Layout boxes, no transforms.
      const shownNow = readout.textContent;
      readout.textContent = `${total} / ${total}`;
      const left = readout.getBoundingClientRect().left;
      readout.textContent = shownNow;
      const edge = Math.max(
        ...Array.from(scroller.children, (child) => child.getBoundingClientRect().right - parseFloat(getComputedStyle(child).paddingRight)),
      );
      clear = left >= edge;
      for (const mark of marks) {
        const start = Math.min(1, Math.max(0, (mark.offset - READ_LINE * viewHeight) / geometry.max));
        const y = Math.round(start * geometry.travel + READ_LINE * geometry.height);
        if (y !== mark.y) mark.tick.style.transform = `translateY(${(mark.y = y)}px)`;
      }
      shown = ""; // the names may have changed (language): rebuild the text on the next render
    },

    render(scrollTop, thumbY, geometry, heading = scrollTop) {
      const sectionAt = (top: number) => currentSection(marks.map((mark) => mark.offset - top), viewHeight);
      const passed = sectionAt(scrollTop), index = sectionAt(heading);
      const showing = pointed ? `p${marks.indexOf(pointed)}` : `c${index}`;
      const next = showing === shown ? text : label(pointed ? marks.indexOf(pointed) : index, Boolean(pointed));
      if (passed !== current) {
        marks.forEach((mark, i) => mark.tick.toggleAttribute("data-passed", i <= passed));
        current = passed;
      }
      if (showing !== shown) {
        shown = showing;
        if (next !== text) readout.textContent = text = next;
        sync();
      }
      const centre = pointed ? pointed.y + 0.5 : thumbY + geometry.height / 2;
      const y = Math.round(Math.min(floor - half, Math.max(half + 1, centre)) - half);
      if (y !== readoutY) readout.style.transform = `translateY(${(readoutY = y)}px)`;
    },

    wake,

    hold(on) {
      if (on === held) return;
      held = on;
      if (on) sync();
      else wake();
    },

    point(y) {
      let next: Mark | undefined;
      if (y !== null) {
        let best = TICK_REACH;
        for (const mark of marks) {
          const distance = Math.abs(mark.y + 0.5 - y);
          if (distance <= best) [best, next] = [distance, mark];
        }
      }
      if (next !== pointed) {
        pointed?.tick.removeAttribute("data-hover");
        next?.tick.setAttribute("data-hover", "");
        pointed = next;
        rail.toggleAttribute("data-tick", Boolean(next));
      }
      return next?.section;
    },

    offsetOf: (section) => offsetOf(scroller, section),

    destroy() {
      clearTimeout(timer);
    },
  };
}
