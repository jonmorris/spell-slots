/** Works out when a reminder is due. Shared with the server that sends them, so it knows nothing about spells. */

import { addDays, weekday } from './date'

/** They stop by themselves when the app hasn't been opened for this long, and the server forgets the device. */
export const DAYS_KEPT = 14
/** How often a device in use says so. The server allows this much on top. */
export const RENEW_DAYS = 3

/** All the server knows of a reminder: when to send it, and dates not to. */
export interface SendTime {
  id: string
  time: string
  days: number[]
  skip: string[]
}

/** The date and time somewhere, as if it were UTC. */
function wallClock(at: number, zone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(at)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
}

/** When a local date and time happens. A time the clocks skip in spring comes an hour later. */
export function timeIn(zone: string, date: string, time: string): number {
  const wanted = Date.parse(`${date}T${time}:00Z`)
  const offset = (at: number) => wallClock(at, zone) - Math.floor(at / 1000) * 1000
  const first = wanted - offset(wanted)
  const second = wanted - offset(first)
  // They differ only around a clock change. The one that reads right wins.
  return wallClock(second, zone) === wanted ? second : wallClock(first, zone) === wanted ? first : Math.max(first, second)
}

/** The next moment anything is due after `after`, and everything due then. Null if nothing is. */
export function nextSend(times: SendTime[], zone: string, after: number): { at: number; ids: string[] } | null {
  const today = new Date(wallClock(after, zone)).toISOString().slice(0, 10)
  let next: { at: number; ids: string[] } | null = null
  for (const { id, time, days, skip } of times) {
    // Two weeks, so skipping today and tomorrow never hides a weekly one.
    for (let n = 0; n <= 14; n++) {
      const date = addDays(today, n)
      if (!days.includes(weekday(date)) || skip.includes(date)) continue
      const at = timeIn(zone, date, time)
      if (at <= after) continue
      if (!next || at < next.at) next = { at, ids: [id] }
      else if (at === next.at) next.ids.push(id)
      break
    }
  }
  return next
}
