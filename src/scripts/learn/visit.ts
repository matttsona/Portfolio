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
