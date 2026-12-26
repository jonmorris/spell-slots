import type { Moment } from '../game/moments'

/** Milliseconds on, off, on and so on. */
const PATTERNS: Record<Moment, number[]> = {
  cantrip: [20],
  cast: [20],
  ward: [20],
  dayDone: [20, 90, 35],
  levelUp: [30, 50, 30, 50, 120],
}

/**
 * Whether this looks like a device that can vibrate. Browsers on computers have the call too
 * and ignore it, so it also has to be used mainly by touch. iPhones don't have it.
 */
export const canVibrate = (): boolean =>
  typeof navigator.vibrate === 'function' && window.matchMedia('(pointer: coarse)').matches

/** Only ever an extra: everything it marks also shows on the screen. */
export function vibrateFor(moment: Moment): void {
  if (!canVibrate()) return
  const buzz = () => navigator.vibrate(PATTERNS[moment])
  // Browsers ignore this until a first touch has ended. Holding a spell right after opening
  // the app finishes sooner than that, so the buzz comes as the finger lifts.
  if (navigator.userActivation?.hasBeenActive === false) window.addEventListener('pointerup', buzz, { once: true })
  else buzz()
}
