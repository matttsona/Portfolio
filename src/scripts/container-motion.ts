import { gsap } from "gsap";

/** Shared geometry choreography for the panel and persistent navigation slots. */
export const CONTAINER_MOTION = {
  ease: "power3.inOut",
  expand: 0.76,
  resize: 0.46,
  slash: 36,
};

/**
 * The About panel opens over the page at the click: a fast start and a soft landing, and a shorter
 * close. Each move starts from where the panel is, so it takes the matching share of the duration.
 * power4 rather than expo: expo.out covers a fifth to a third of the way in the first frame, which
 * reads as a jump; power4.out is half way at 80ms and lands softly. `slash` is the front's lean.
 */
export const ABOUT_MOTION = {
  open: { duration: 0.5, ease: "power4.out" },
  close: { duration: 0.4, ease: "power3.out" },
  slash: CONTAINER_MOTION.slash,
} as const;

export function createContainerTimeline(options: gsap.TimelineVars = {}): gsap.core.Timeline {
  return gsap.timeline({
    ...options,
    paused: true,
    defaults: { duration: CONTAINER_MOTION.resize, ease: CONTAINER_MOTION.ease, ...options.defaults },
  });
}
