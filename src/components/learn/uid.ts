let made = 0;

/** An id for a component that is in the page more than once (a lesson's two languages). Build time only. */
export const uid = (name: string): string => `${name}-${++made}`;
