/** Public URLs are independent of the selected language. */
export const routes = { home: "/home", about: "/about", notFound: "/404" } as const;

/** The AI course: its index; its lessons are under it. */
export const COURSE = "/learn/ai";

export const isCoursePath = (pathname: string): boolean => pathname === COURSE || pathname.startsWith(`${COURSE}/`);

export function isHomePath(pathname: string): boolean {
  return pathname.replace(/\/+$/, "") === routes.home;
}

export function isAboutPath(pathname: string): boolean {
  return pathname.replace(/\/+$/, "") === routes.about;
}
