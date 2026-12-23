// A title that is put away and then put together again, letter by letter (print.ts). Three steps, for whoever
// decides when: hold() hides it, raise() has its letters come, show() is the title at once. The reading
// page's scroll does it (reading-reveal.ts), and a long jump for the title it lands on (jump.ts).
// Hidden, it is only transparent: to the browser and to screen readers it is the same title all along.
import { endPrint, isPrinting, readyTitle, type Ready } from "./print";

const held = new Set<HTMLElement>();
const rising = new Set<HTMLElement>();

/** Hidden, and nobody has raised it yet. */
export const isHeadingHeld = (heading: HTMLElement) => held.has(heading);

export function holdHeading(heading: HTMLElement): void {
  if (held.has(heading)) return;
  endPrint(heading);
  rising.delete(heading);
  held.add(heading);
  heading.style.opacity = "0";
}

/** Makes a held heading ready to come in: see print.ts. */
export function readyHeading(heading: HTMLElement): Ready {
  const scroller = heading.closest<HTMLElement>("[data-page-scroller]");
  const ready = scroller && held.has(heading) ? readyTitle(heading, scroller) : null;
  return (delay) => {
    if (!held.delete(heading)) return;
    ready?.(delay);
    if (isPrinting(heading)) rising.add(heading);
    else endPrint(heading);
  };
}

/** Brings a held heading in now. */
export function raiseHeading(heading: HTMLElement): void {
  try {
    readyHeading(heading)(0);
  } catch (error) {
    console.error(error);
    held.add(heading);
    showHeading(heading);
  }
}

/** The heading whole, whatever it was doing. */
export function showHeading(heading: HTMLElement): void {
  if (held.delete(heading) || rising.delete(heading)) endPrint(heading);
}

/** Every heading of a page whole: the page is going, or its text has changed. */
export function showHeadings(): void {
  for (const heading of [...held, ...rising]) showHeading(heading);
}
