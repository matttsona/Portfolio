// What the index remembers while a reader goes back and forth between it and the lessons: the view, the lesson and the
// word open on the map (map/course-map.ts), the search and the filters (index-filters.ts), the word one has left the
// sphere for (map/map-return.ts). From the home the course opens at its beginning: it is all forgotten there.
export const VISIT = { map: "portfolio-learn-map", filters: "portfolio-learn-filters", point: "portfolio-learn-from-sphere" } as const;

export function forgetVisit(): void {
  try {
    for (const key of Object.values(VISIT)) sessionStorage.removeItem(key);
  } catch {
    // Nothing was kept either.
  }
}

const VIEWS = ["list", "path", "map"] as const;
export interface Kept {
  view: (typeof VIEWS)[number];
  lesson: string | null;
  /** Its words are open, and the one being read. */
  inside: boolean;
  word: string | null;
  /** Another page has just asked for this view by name. */
  asked?: boolean;
}
export function readKept(): Kept {
  try {
    const { view, lesson, inside, word, asked } = JSON.parse(sessionStorage.getItem(VISIT.map) ?? "{}");
    return { view: VIEWS.find((one) => one === view) ?? "list", lesson: typeof lesson === "string" ? lesson : null, inside: inside === true, word: typeof word === "string" ? word : null, asked: asked === true };
  } catch {
    return { view: "list", lesson: null, inside: false, word: null };
  }
}
export function keep(kept: Kept): void {
  try {
    sessionStorage.setItem(VISIT.map, JSON.stringify(kept));
  } catch {
    // Not remembered: the index opens as a list.
  }
}

/** The index opens on this view: its name was pressed on another page (CourseViews.astro). It is the map that is wanted, not a sphere left open on it. */
export const askForView = (view: Kept["view"]): void => keep({ ...readKept(), view, inside: false, word: null, asked: true });
