const DAY_MS = 24 * 60 * 60 * 1000
const pad = (n: number) => (n < 10 ? `0${n}` : String(n))
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** The local calendar date. A day ends at local midnight. */
export function dayKey(at: Date | number): string {
  return toKey(new Date(at))
}

export function keyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, delta: number): string {
  const d = keyToDate(key)
  d.setDate(d.getDate() + delta)
  return toKey(d)
}

export function daysBetween(a: string, b: string): number {
  return Math.round((keyToDate(b).getTime() - keyToDate(a).getTime()) / DAY_MS)
}

export function weekday(key: string): number {
  return keyToDate(key).getDay()
}

/** Weekdays in words: "Every day", or "Mon, Wed, Fri". */
export function weekdaysInWords(days: number[]): string {
  if (days.length === 7) return 'Every day'
  return [...days].sort().map((d) => weekdayName(d, 'short')).join(', ')
}

/** The name of a weekday, 0 for Sunday. */
export const weekdayName = (day: number, style: 'long' | 'short' | 'narrow') =>
  new Date(2026, 1, 1 + day).toLocaleDateString(undefined, { weekday: style })

export function msUntilNextDay(at: Date | number): number {
  const now = new Date(at)
  const next = new Date(now)
  next.setHours(24, 0, 0, 0)
  return next.getTime() - now.getTime()
}

export function formatLong(key: string): string {
  return keyToDate(key).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
}

/** A date without its weekday, such as January 31. */
export const formatDate = (key: string): string => keyToDate(key).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })

export function formatDay(key: string, today: string): string {
  if (key === today) return 'Today'
  if (key === addDays(today, -1)) return 'Yesterday'
  if (key === addDays(today, 1)) return 'Tomorrow'
  return keyToDate(key).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}
