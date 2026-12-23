// "Back to top" on the manifest pages: a link to #top, so it works without JS. With JS it is a jump to the
// top (jump.ts; at once under reduced motion) that leaves the URL alone, and moves focus to the page's
// first heading. While the page is already at the top it looks quieter (data-at-top) but stays visible and
// usable. global.css fixes it in the scroller's corner.
import type { PageFeature } from "../page-features";
import { jumpTo, titleOf } from "./jump";
import { scrollerOf } from "./motion";

export function mountBackToTop(button: HTMLElement): PageFeature {
  const scroller = scrollerOf(button);
  if (!scroller) return { root: button, destroy() {} };
  let frame = 0;
  let atTop: boolean | undefined;

  const update = () => {
    frame = 0;
    const now = scroller.scrollTop < 1;
    if (now !== atTop) button.toggleAttribute("data-at-top", (atTop = now));
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); // also keeps the ClientRouter and the URL out of it
    const heading = titleOf(scroller);
    jumpTo(scroller, () => 0, {
      heading,
      // Focus goes where the page begins (made focusable for this), without moving the view again. A reader
      // who took over on the way keeps it where it was.
      landed() {
        if (!heading) return;
        if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      },
    });
  };

  button.addEventListener("click", onClick);
  scroller.addEventListener("scroll", schedule, { passive: true });
  update();

  return {
    root: button,
    destroy() {
      if (frame) cancelAnimationFrame(frame);
      button.removeEventListener("click", onClick);
      scroller.removeEventListener("scroll", schedule);
      button.removeAttribute("data-at-top");
    },
  };
}
