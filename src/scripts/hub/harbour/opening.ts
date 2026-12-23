// The way from the home to the page of one of its houses (manifest/passage.ts), as the scene has it: the house's light
// flares and spreads over the town, as a star's does. The link stays a link: whoever goes there, by it or by the
// browser's Forward, finds the scene that is mounted and asks for the light.
import type { Light } from "../../manifest/passage-paper";

type Open = (path: string) => Light | null;
let scene: Open | null = null;

/** The scene is there, and can open its houses. Returns the way to take that back. */
export function offerHouses(open: Open): () => void {
  scene = open;
  return () => {
    if (scene === open) scene = null;
  };
}

/** Opens the house whose page is at this path. Null: there is none, or it is out of the view. */
export const openHouse: Open = (path) => scene?.(path) ?? null;
