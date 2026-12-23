// The demo kit is fetched by the pages that have something for it, not by every page of the site. It mounts a moment
// after the page then; a page left in the meantime never mounts it.
import type { PageFeature } from "../page-features";

export function mountDemos(root: HTMLElement): PageFeature {
  let alive = true, kit: PageFeature | undefined;
  if (root.querySelector("[data-demo], [data-code-of], [data-exercise], [data-symbol]")) {
    import("./kit/demo").then(
      ({ mountLearnDemos }) => {
        if (alive) kit = mountLearnDemos(root);
      },
      () => {
        // Not delivered: as the kit does for a demo that fails, the description stays, and says so.
        for (const frame of root.querySelectorAll<HTMLElement>("[data-demo]")) {
          frame.dataset.failed = "";
          frame.querySelector<HTMLElement>("[data-demo-problem]")!.hidden = false;
        }
      },
    );
  }
  return {
    root,
    destroy() {
      alive = false;
      kit?.destroy();
    },
  };
}
