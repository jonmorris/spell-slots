import type { Moment } from '../game/moments'

/**
 * Milliseconds on, off, on and so on. No buzz is under 40: many phones have a motor too slow
 * to be felt in less, and give no sign that nothing happened.
 */
const PATTERNS: Record<Moment, number[]> = {
  cantrip: [40],
  cast: [50],
  ward: [50],
  dayDone: [50, 90, 90],
  levelUp: [60, 60, 60, 60, 200],
}

/**
 * A short buzz like a cast, then a long one. Android treats anything up to a second as touch
 * feedback, which has its own setting, so feeling only the long one points to that setting.
 */
const TEST = [50, 700, 1200]

/**
 * Whether this looks like a device that can vibrate. Browsers on computers have the call too
 * and ignore it, so it also has to be used mainly by touch. iPhones don't have it.
 */
export const canVibrate = (): boolean =>
  typeof navigator.vibrate === 'function' && window.matchMedia('(pointer: coarse)').matches

/** Only ever an extra: everything it marks also shows on the screen. */
export function vibrateFor(moment: Moment): void {
  if (canVibrate()) navigator.vibrate(PATTERNS[moment])
}

/** Whether the browser took it. It can't say whether the phone then did anything. */
export const testVibration = (): boolean => navigator.vibrate(TEST)
