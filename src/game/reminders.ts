/**
 * Reminders the player sets for themselves: when each one goes, and what it says. The words
 * are worked out here, on the device. The server that sends them only ever gets `timesOf`.
 */

import { addDays } from './date'
import type { SendTime } from './sendTimes'
import { getDay } from './state'
import type { GameState, Reminder } from './types'

export const MOST_REMINDERS = 10
/** A longer one gets cut off on a lock screen. */
export const REMINDER_LENGTH = 80

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]

/** What everyone starts with. Both are off until the player turns them on. */
export const firstReminders = (): Reminder[] => [
  { id: 'morning', time: '08:00', days: EVERY_DAY, on: false, text: '', names: false },
  { id: 'evening', time: '20:00', days: EVERY_DAY, on: false, text: '', names: false },
]

const isEvening = (time: string) => time >= '17:00'

/** What it is called in the list. */
export const reminderName = ({ time, text }: Pick<Reminder, 'time' | 'text'>) =>
  text || (isEvening(time) ? 'Evening' : time >= '12:00' ? 'Afternoon' : 'Morning')

/** A time as the player's device writes it, such as 8:00 AM. */
export const formatTime = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return new Date(2026, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

export const byTime = (reminders: Reminder[]) => [...reminders].sort((a, b) => a.time.localeCompare(b.time))

/* ---------------------------------------------------------------- what it says */

export interface Line {
  title: string
  body: string
}

const OPEN: Line = { title: 'Your spellbook is open', body: 'Choose what today is for.' }

function lineFor(state: GameState, { time, text, names }: Reminder, date: string): Line {
  if (text) return { title: text, body: '' }
  const { items, rest } = getDay(state, date)
  // The server is told to skip these. This is for when it couldn't be reached.
  if (rest) return { title: 'A day to rest', body: 'There’s nothing you need to do today.' }

  const left = items.filter((i) => !i.done)
  const finished = items.length > 0 && left.length === 0
  if (isEvening(time)) {
    // The day after isn't known yet, because a repeat may still fill it.
    if (date > state.today) return { title: 'Your spellbook is open', body: 'Pick a spell for tomorrow, or leave it for the morning.' }
    const next = getDay(state, addDays(date, 1))
    const ready = next.items.length > 0 || Boolean(next.rest)
    if (finished) return { title: 'Done. Take a long rest.', body: ready ? 'Tomorrow is ready too.' : 'You can pick a spell for tomorrow first, if you like.' }
    if (ready) return { title: 'Tomorrow is ready', body: items.length > 0 ? 'Finished something today? Cast it before midnight.' : 'Nothing else to plan tonight.' }
    if (items.length === 0) return { title: 'Tomorrow is wide open', body: 'Pick a spell for it, or leave it for the morning.' }
    return { title: 'How did today go?', body: 'Cast what you finished, and pick a spell for tomorrow if you like.' }
  }
  if (items.length === 0) return OPEN
  if (finished) return { title: 'Done. Take a long rest.', body: 'Everything you prepared for today is done.' }
  const kind = left.every((i) => i.ward) ? 'ward' : 'spell'
  return {
    title: `${left.length} ${kind}${left.length === 1 ? '' : 's'} for today`,
    body: names ? left.map((i) => i.name).join(' · ') : 'Open your spellbook to see what you chose.',
  }
}

/** What each reminder says today, tomorrow and on any day after, kept on the device for when it arrives. */
export type Lines = Record<string, { [date: string]: Line }>

export function linesOf(state: GameState): Lines {
  const tomorrow = addDays(state.today, 1)
  return Object.fromEntries(
    state.reminders.filter((r) => r.on).map((r) => [r.id, {
      [state.today]: lineFor(state, r, state.today),
      [tomorrow]: lineFor(state, r, tomorrow),
      later: lineFor(state, r, addDays(state.today, 2)),
    }]),
  )
}

/* ---------------------------------------------------------------- when it goes */

/** A rest day is quiet, except for a reminder in the player's own words, which could be anything. */
export function timesOf(state: GameState): SendTime[] {
  const resting = [state.today, addDays(state.today, 1)].filter((date) => getDay(state, date).rest)
  return state.reminders
    .filter((r) => r.on && r.days.length > 0)
    .map(({ id, time, days, text }) => ({ id, time, days, skip: text ? [] : resting }))
}
