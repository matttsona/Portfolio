// The page is busy with something the visitor is watching, such as its own arrival: what can wait, waits (the
// harbour made ready ahead, hub/harbour/warm.ts).

/** Whatever happens to the work, a page is not busy with it for longer than this (ms). */
const MOST = 6000;
const works = new Set<object>();

/** Something begins. The function returned says that it is over; it may be called more than once. */
export function busy(): () => void {
  const work = {};
  const over = () => {
    works.delete(work);
    clearTimeout(limit);
  };
  const limit = setTimeout(over, MOST);
  works.add(work);
  return over;
}

export const isBusy = (): boolean => works.size > 0;

const scenes = new Set<object>();

/** A scene moves, for as long as it likes: a late frame would show. The function returned says that it has stopped. */
export function moving(): () => void {
  const scene = {};
  scenes.add(scene);
  return () => void scenes.delete(scene);
}

export const isMoving = (): boolean => scenes.size > 0;
