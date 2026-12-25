// A table wider than the text scrolls sideways (LessonLayout.astro), and so do the signs of a long formula on the formula
// sheet: by keyboard too, so they take the focus then, and only then.
import type { PageFeature } from "../page-features";

export function mountTables(root: HTMLElement): PageFeature {
  // (Told also when the language or the screen changes, and when a block opens.)
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      if (target.scrollWidth > target.clientWidth) target.setAttribute("tabindex", "0");
      else target.removeAttribute("tabindex");
    }
  });
  for (const table of root.querySelectorAll("[data-locale] table, [data-scrolls]")) sizes.observe(table);
  return { root, destroy: () => sizes.disconnect() };
}
