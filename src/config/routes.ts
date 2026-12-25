/** Public URLs are independent of the selected language. */
export const routes = { home: "/home", about: "/about", notFound: "/404" } as const;

/** The AI course: its index; its lessons are under it. */
export const COURSE = "/learn/ai";
/** The pages beside the index: the glossary and the formula sheet. No course can have their addresses. */
export const COURSE_PAGES = { glossary: `${COURSE}/glossario`, formulas: `${COURSE}/formule` } as const;

export const isCoursePath = (pathname: string): boolean => pathname === COURSE || pathname.startsWith(`${COURSE}/`);

export function isHomePath(pathname: string): boolean {
  return pathname.replace(/\/+$/, "") === routes.home;
}

export function isAboutPath(pathname: string): boolean {
  return pathname.replace(/\/+$/, "") === routes.about;
}
