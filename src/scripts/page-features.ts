// Page-scoped behaviours: mounted on the swapped-in page, destroyed before the next swap.
// app.ts owns the lifecycle; each feature owns its timelines, triggers, observers and listeners.
import { mountAdrift } from "./adrift";
import { mountHarbour } from "./hub/harbour/scene";
import { mountAskAi } from "./learn/ask-ai";
import { mountConceptCards } from "./learn/concept-card";
import { mountDeepen } from "./learn/deepen";
import { mountIndexFilters } from "./learn/index-filters";
import { mountDemos } from "./learn/demos";
import { mountLookup } from "./learn/lookup";
import { mountCourseMap } from "./learn/map/course-map";
import { mountCoursePath } from "./learn/path/course-path";
import { mountMapReturn } from "./learn/map/map-return";
import { mountProgress } from "./learn/progress";
import { mountReport } from "./learn/report";
import { mountTables } from "./learn/tables";
import { forgetVisit } from "./learn/visit";
import { mountBackToTop } from "./manifest/back-to-top";
import { mountJumps } from "./manifest/jump";
import { mountReadingReveal } from "./manifest/reading-reveal";
import { mountScrollRail } from "./manifest/scroll-rail";
import { mountStorySymbol } from "./manifest/symbol/symbol";
import { mountTocTracker } from "./manifest/toc-tracker";
import { mountScrollMemory } from "./scroll-memory";
import { mountSmoothScroll } from "./smooth-scroll";

export interface PageFeature {
  readonly root: HTMLElement;
  destroy(): void;
}

type MountFeature = (root: HTMLElement) => PageFeature;

/** selector → mount. Every element matching a selector gets its own feature instance. */
const FEATURES: ReadonlyArray<readonly [selector: string, mount: MountFeature]> = [
  ["[data-harbour]", mountHarbour],
  // From the home the course opens at its beginning, whatever was left open on its index.
  ["[data-harbour]", (root) => (forgetVisit(), { root, destroy() {} })],
  ["[data-adrift]", mountAdrift],
  ["[data-story-symbol]", mountStorySymbol],
  ["[data-reading]", mountReadingReveal],
  ["[data-page-scroller]", mountScrollMemory],
  ["[data-page-scroller]", mountSmoothScroll],
  ["[data-page-scroller]", mountJumps],
  ["[data-page-scroller]", mountScrollRail],
  ["[data-reading]", mountTocTracker],
  ["[data-learn]", mountTocTracker],
  ["[data-back-to-top]", mountBackToTop],
  ["[data-learn]", mountDemos],
  // Before the cards: a term inside a block gets the focus back once the block is open.
  ["[data-learn]", mountDeepen],
  ["[data-learn]", mountConceptCards],
  ["[data-learn]", mountTables],
  ["[data-ask]", mountAskAi],
  ["[data-report]", mountReport],
  ["[data-progress]", mountProgress],
  ["[data-map-return]", mountMapReturn],
  ["[data-course-map]", mountCourseMap],
  // After the one that says which view is there.
  ["[data-course-map]", mountCoursePath],
  // After the map, which shows what they leave out.
  ["[data-course-map]", mountIndexFilters],
  ["[data-lookup]", mountLookup],
  ["[data-lookup]", mountTables],
];

const active: { mount: MountFeature; feature: PageFeature }[] = [];

/** One that fails costs itself: the others, and the page change under way, go on. */
function guarded<T>(run: () => T): T | undefined {
  try {
    return run();
  } catch (error) {
    console.error(error);
  }
}

/** Idempotent per (feature, root), also when the mount failed: page-load after after-swap does not mount twice. */
export function mountPageFeatures(doc: Document): void {
  // A root that left the document without a swap (e.g. HMR) must not keep its triggers.
  for (let i = active.length - 1; i >= 0; i--) {
    if (active[i].feature.root.isConnected) continue;
    const [{ feature }] = active.splice(i, 1);
    guarded(() => feature.destroy());
  }
  for (const [selector, mount] of FEATURES) {
    for (const root of doc.querySelectorAll<HTMLElement>(selector)) {
      if (active.some((entry) => entry.mount === mount && entry.feature.root === root)) continue;
      active.push({ mount, feature: guarded(() => mount(root)) ?? { root, destroy() {} } });
    }
  }
}

export function destroyPageFeatures(): void {
  for (const { feature } of active.splice(0).reverse()) guarded(() => feature.destroy());
}
