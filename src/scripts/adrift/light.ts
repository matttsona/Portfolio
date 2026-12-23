// The far lighthouse's light, as it comes over the open sea: a wedge from the lamp, turning on the water
// (pure maths, art pixels). Like the harbour's beam it is the scene in negative, dithered away towards its
// sides; out here only a veil of it is left on the waves, and all of it on what it meets, the digits.

export interface Light {
  /** The lamp's foot on the horizon. */
  x: number;
  y: number;
  /** Where it points, radians on the water: 0 to the right along the horizon, π/2 at the viewer; past π it is behind it. */
  angle: number;
}

/** Half its opening (radians), and how flat the water lies. */
const OPENING = 0.17, FLAT = 0.5;
/** The veil on the water, from its sides in: how much of the sea is turned over, the share of the opening, and how far it goes (shares of the reach). */
export const VEIL = [
  { keep: 1 / 16, share: 1, reach: 1 },
  { keep: 1 / 8, share: 0.86, reach: 0.8 },
  { keep: 3 / 16, share: 0.7, reach: 0.62 },
  { keep: 1 / 4, share: 0.54, reach: 0.46 },
  { keep: 3 / 8, share: 0.36, reach: 0.32 },
] as const;
/** The digits in it, step by step. */
export const LIT = [1 / 4, 1 / 2, 3 / 4, 1] as const;

const TAU = Math.PI * 2;
const wrap = (angle: number) => angle - TAU * Math.round(angle / TAU);

/** Whether any of it is on this side of the horizon. */
export const shines = ({ angle }: Light) => Math.sin(angle) > -Math.sin(OPENING);

/** The outline of a step of the veil, whose whole reach is `far` px: the points after the lamp, x and y in turn. Its end is round. */
export function veilOutline(light: Light, step: number, far: number): number[] {
  const { x, y, angle } = light, { share, reach } = VEIL[step], points: number[] = [];
  for (let t = -1; t <= 1; t += 0.25) {
    const a = angle + OPENING * share * t, long = far * reach * (0.55 + 0.45 * Math.sqrt(1 - t * t));
    points.push(x + Math.cos(a) * long, y + Math.sin(a) * long * FLAT);
  }
  return points;
}

/** How much of the light falls on something standing on the water at a point: 0, or a step of LIT and one. */
export function lightAt(light: Light, x: number, foot: number): number {
  if (!shines(light)) return 0;
  const off = Math.abs(wrap(Math.atan2((foot - light.y) / FLAT, x - light.x) - light.angle)) / OPENING;
  return off >= 1 ? 0 : Math.min(LIT.length, 1 + Math.floor((1 - off) * LIT.length * 1.7));
}

/** The lamp seen from here, 0 … 1: it flashes as its light passes the viewer. */
export const flashOf = ({ angle }: Light) => Math.max(0, Math.cos(wrap(angle - Math.PI / 2))) ** 14;
