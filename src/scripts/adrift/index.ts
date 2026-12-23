// The page that is not there (/404) is a stretch of open sea (scene.ts). Its code comes only with that page;
// until it does, and if it never does, the page is its heading and its link.
import { busy } from "../page-busy";
import type { PageFeature } from "../page-features";

export function mountAdrift(root: HTMLElement): PageFeature {
  let scene: PageFeature | null = null, gone = false;
  const loaded = busy();
  import("./scene")
    .then(({ mountScene }) => {
      if (!gone) scene = mountScene(root);
    })
    .catch((error) => console.error(error))
    .finally(loaded);
  return {
    root,
    destroy() {
      gone = true;
      loaded();
      scene?.destroy();
    },
  };
}
