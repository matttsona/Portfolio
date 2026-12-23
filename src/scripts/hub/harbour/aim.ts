// Where the observatory's light points (pure logic, no DOM; the lighthouse only turns, scene.ts): a spot
// in the sky, in world px. The spot eases towards a target in a straight line. A pointer or a keyboard
// focus gives it one, for as long as it is there, moving or still; a tap, with no pointer left behind,
// gives it one for four seconds. Then it goes back to its own rest: on a manifesto's star, the nearest, and after a good while there it glides to the next
// one. Without motion (reduced motion or paused) it never moves by itself, and a target is reached at once.

import type { Point } from "./iso";

/** Seconds a tap's aim holds. */
export const TAP_HOLD = 4;
/** Closer than this (world px) the spot is there. */
const ARRIVED = 0.05;

export interface SpotOptions {
  /** Easing rate (1/s) and top speed (world px/s) towards a target. */
  rate: number;
  maxSpeed: number;
  /** Seconds on each star before it glides to the next. */
  dwell: number;
}

type Hold = { kind: "pointer"; until: number } | { kind: "focus" } | { kind: "lock" };

export class Spot {
  x: number;
  y: number;
  private readonly target: Point = { x: 0, y: 0 };
  private hold: Hold | null = null;
  /** Where it rests by itself: never empty. */
  private stops: readonly Point[];
  private stop: Point;
  private stayed = 0;

  constructor(private readonly options: SpotOptions, stops: readonly Point[]) {
    this.stops = stops;
    this.stop = stops[0];
    this.x = this.stop.x;
    this.y = this.stop.y;
  }

  /** Whether a pointer, a focus or a lock holds it (its own motion is suspended). */
  get held(): boolean {
    return this.hold !== null;
  }

  /** What holds it, for the scene's probe: "pointer", "focus", "lock" or "auto". */
  get mode(): string {
    return this.hold?.kind ?? "auto";
  }

  /** Whether it is still easing towards a held target (the scene draws at full rate meanwhile). */
  get moving(): boolean {
    return this.hold !== null && Math.hypot(this.target.x - this.x, this.target.y - this.y) > ARRIVED;
  }

  /** Whether what holds it runs out by itself (a tap): the scene must keep the time meanwhile. */
  get timed(): boolean {
    return this.hold?.kind === "pointer" && this.hold.until !== Infinity;
  }

  /** The stars it may rest on (those in view): it keeps the one it is on if that is still among them. */
  rests(stops: readonly Point[]): void {
    if (!stops.length) return;
    this.stops = stops;
    if (!stops.includes(this.stop)) this.nearest();
  }

  /** A pointer is over the sky, at `p`: held until it leaves. `until`: a tap's end instead (seconds). */
  point(p: Point, until = Infinity): void {
    if (this.hold?.kind === "lock" || this.hold?.kind === "focus") return;
    this.aim(p);
    this.hold = { kind: "pointer", until };
  }

  /** The pointer left the sky: back to its own rest (a tap keeps its time). */
  leave(): void {
    if (this.hold?.kind === "pointer" && !this.timed) this.free();
  }

  /** A keyboard focus (or a first tap) on a star: held until released. */
  focus(p: Point): void {
    if (this.hold?.kind === "lock") return;
    this.aim(p);
    this.hold = { kind: "focus" };
  }

  /** The focus left: back to its own rest. */
  release(): void {
    if (this.hold?.kind === "focus") this.free();
  }

  /** Locked on a target (a chosen star), straight away: nothing moves it after. */
  lock(p: Point): void {
    this.aim(p);
    this.x = p.x;
    this.y = p.y;
    this.hold = { kind: "lock" };
  }

  unlock(): void {
    if (this.hold?.kind === "lock") this.free();
  }

  /** Back to the first star at once (reduced motion turned on). */
  rest(): void {
    if (this.hold?.kind === "lock") return;
    this.hold = null;
    this.settle();
  }

  /**
   * Advances by dt seconds at time `now`; true when the spot moved. `ease`: a held light eases to its
   * target (otherwise it is there at once). `own`: what an unheld light does — its own motion, stay
   * where it is (the visitor paused the scene) or go to rest (reduced motion).
   */
  step(dt: number, now: number, ease: boolean, own: "move" | "freeze" | "rest"): boolean {
    const { x, y } = this;
    if (this.hold?.kind === "pointer" && now >= this.hold.until) this.free();
    if (this.hold) {
      if (ease) this.approach(this.target, this.options.rate, this.options.maxSpeed, dt);
      else {
        this.x = this.target.x;
        this.y = this.target.y;
      }
    } else if (own === "rest") {
      this.settle();
    } else if (own === "move") {
      if (this.x === this.stop.x && this.y === this.stop.y) {
        this.stayed += dt;
        if (this.stayed >= this.options.dwell && this.stops.length > 1) {
          this.stop = this.stops[(this.stops.indexOf(this.stop) + 1) % this.stops.length];
          this.stayed = 0;
        }
      } else this.approach(this.stop, this.options.rate * 0.5, this.options.maxSpeed * 0.3, dt);
    }
    return this.x !== x || this.y !== y;
  }

  private free(): void {
    this.hold = null;
    this.nearest();
  }

  private aim(p: Point): void {
    this.target.x = p.x;
    this.target.y = p.y;
  }

  private settle(): void {
    this.stop = this.stops[0];
    this.stayed = 0;
    this.x = this.stop.x;
    this.y = this.stop.y;
  }

  private nearest(): void {
    const far = (p: Point) => Math.hypot(p.x - this.x, p.y - this.y);
    this.stop = this.stops.reduce((best, p) => (far(p) < far(best) ? p : best));
    this.stayed = 0;
  }

  /** A step towards `goal`: exponential settling, at most `maxSpeed`, frame-rate independent. */
  private approach(goal: Point, rate: number, maxSpeed: number, dt: number): void {
    const dx = goal.x - this.x, dy = goal.y - this.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= ARRIVED) {
      this.x = goal.x;
      this.y = goal.y;
      return;
    }
    const share = Math.min(distance * (1 - Math.exp(-rate * dt)), maxSpeed * dt) / distance;
    this.x += dx * share;
    this.y += dy * share;
  }
}
