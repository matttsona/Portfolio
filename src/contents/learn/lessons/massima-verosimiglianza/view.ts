// What the lesson's demos share: the height of their drawings and a curve over the probabilities.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import "./view.css";

export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least = 200, most = 320) => Math.max(least, Math.min(most, Math.floor(room() - rest)));
/** Points of a curve from `from` to `to`, in per cent. */
export const curve = (of: (p: number) => number, from = 0.5, to = 99.5, steps = 240) => Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps).map((x) => ({ x, y: of(x / 100) }));
