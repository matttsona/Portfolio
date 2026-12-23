// Site-styled scrollbar for the page scroller (manifest pages). The native one is hidden only while
// this rail is mounted, so without JS the page keeps its native scrollbar.
//
// The rail is a fixed element outside the scroller (it must not scroll with the content), aligned to
// the scroller's right edge. Its 1px track sits on the page-gutter grid line instead of adding a
// second one. The thumb shows the scroll position as it is and a drag writes it as it is, with nothing in
// between. A click is a jump (jump.ts): on a tick to its chapter, elsewhere on the track by a page; while a
// jump runs the thumb slides along the whole way, also where the page itself does not. Ticks and the readout beside the thumb live in rail-marks.ts, owned by this rail.
import type { PageFeature } from "../page-features";
import { cancelJump, jumpOf, jumpTo, onJump, titleOf } from "./jump";
import { onLanguageChange } from "./motion";
import { createRailMarks, type RailGeometry } from "./rail-marks";

/** Thumb never gets shorter than this, however long the page is. */
const MIN_THUMB = 48;
/** A click on the track moves by this share of the viewport. */
const PAGE_STEP = 0.9;

export function mountScrollRail(scroller: HTMLElement): PageFeature {
  const rail = document.createElement("div");
  rail.className = "scroll-rail";
  rail.dataset.scrollRail = "";
  rail.dataset.hidden = "";
  rail.setAttribute("aria-hidden", "true");
  const track = document.createElement("div");
  track.className = "scroll-rail__track";
  const thumb = document.createElement("div");
  thumb.className = "scroll-rail__thumb";
  rail.append(track);
  const marks = createRailMarks(rail, scroller);
  rail.append(thumb);
  document.body.append(rail);
  scroller.dataset.rail = "";

  let frame = 0;
  let hiddenNow = true;
  let stale = true;
  let thumbHeight = 0;
  let thumbY = -1;

  const metrics = (): RailGeometry => {
    const max = scroller.scrollHeight - scroller.clientHeight;
    const length = rail.clientHeight;
    const height = Math.min(length, Math.max(MIN_THUMB, (length * scroller.clientHeight) / Math.max(1, scroller.scrollHeight)));
    return { max, length, height, travel: Math.max(0, length - height) };
  };

  const render = () => {
    frame = 0;
    const geometry = metrics();
    const { max, height, travel } = geometry;
    const overflow = max > 1;
    if (overflow === hiddenNow) {
      hiddenNow = !overflow;
      rail.toggleAttribute("data-hidden", hiddenNow);
    }
    if (!overflow) return;
    const jump = jumpOf(scroller);
    const scrollTop = Math.min(max, Math.max(0, jump?.at ?? scroller.scrollTop));
    const y = Math.round((scrollTop / max) * travel * 100) / 100;
    if (stale) {
      stale = false;
      marks.layout(geometry);
    }
    marks.render(scrollTop, y, geometry, jump?.to);
    if (height !== thumbHeight) thumb.style.height = `${(thumbHeight = height)}px`;
    if (y !== thumbY) thumb.style.transform = `translateY(${(thumbY = y)}px)`;
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };
  /** Layout changed: measure the sections again before the next render. */
  const invalidate = () => {
    stale = true;
    schedule();
  };
  const onScroll = () => {
    schedule();
    marks.wake();
  };

  let drag: { pointerId: number; startY: number; startTop: number } | undefined;
  let hovering = false;
  /** The readout stays while a mouse is on the rail or the thumb is dragged. */
  const holdReadout = () => marks.hold(hovering || drag !== undefined);
  /** Pointer position along the rail, for the ticks. */
  const railY = (event: PointerEvent) => event.clientY - rail.getBoundingClientRect().top;

  const onDown = (event: PointerEvent) => {
    if (drag || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.preventDefault();
    const running = jumpOf(scroller);
    cancelJump(scroller);
    const box = thumb.getBoundingClientRect();
    if (event.clientY >= box.top && event.clientY <= box.bottom) {
      drag = { pointerId: event.pointerId, startY: event.clientY, startTop: scroller.scrollTop };
      rail.setPointerCapture(event.pointerId);
      rail.dataset.dragging = "";
      marks.point(null);
      holdReadout();
      schedule();
    } else if (event.pointerType === "mouse") {
      // A tick jumps to its section; elsewhere the track pages.
      const chapter = marks.point(railY(event));
      if (chapter) {
        jumpTo(scroller, () => marks.offsetOf(chapter), { heading: titleOf(chapter) });
      } else {
        // Quick clicks add up: each pages on from where the last one was going.
        const max = scroller.scrollHeight - scroller.clientHeight;
        const page = (running?.to ?? scroller.scrollTop) + (event.clientY < box.top ? -1 : 1) * scroller.clientHeight * PAGE_STEP;
        jumpTo(scroller, () => Math.max(0, Math.min(max, page)));
      }
    }
  };
  const onMove = (event: PointerEvent) => {
    if (!drag) {
      if (event.pointerType !== "mouse") return;
      marks.point(railY(event));
      schedule();
      return;
    }
    if (event.pointerId !== drag.pointerId) return;
    const { max, travel } = metrics();
    if (travel > 0) scroller.scrollTop = drag.startTop + ((event.clientY - drag.startY) * max) / travel;
  };
  const onEnd = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag = undefined;
    delete rail.dataset.dragging;
    holdReadout();
  };
  const onEnter = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    hovering = true;
    holdReadout();
  };
  const onLeave = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    hovering = false;
    marks.point(null);
    holdReadout();
    schedule();
  };

  rail.addEventListener("pointerdown", onDown);
  rail.addEventListener("pointermove", onMove);
  rail.addEventListener("pointerup", onEnd);
  rail.addEventListener("pointercancel", onEnd);
  rail.addEventListener("lostpointercapture", onEnd);
  rail.addEventListener("pointerenter", onEnter);
  rail.addEventListener("pointerleave", onLeave);
  scroller.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", invalidate);
  // Content height changes (language switch, fonts): the scroller and its children resize.
  const resizes = new ResizeObserver(invalidate);
  resizes.observe(scroller);
  for (const child of scroller.children) resizes.observe(child);
  // The readout's names follow the language even where no height changes.
  const stopLanguage = onLanguageChange(invalidate);
  const stopJumps = onJump(scroller, onScroll);
  schedule();

  return {
    root: scroller,
    destroy() {
      if (frame) cancelAnimationFrame(frame);
      resizes.disconnect();
      stopLanguage();
      stopJumps();
      marks.destroy();
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", invalidate);
      rail.remove();
      delete scroller.dataset.rail;
    },
  };
}
