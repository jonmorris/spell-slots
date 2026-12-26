/**
 * On trial: a spell the player has set to repeat is prepared for them on its weekdays. That
 * is all it does. One not done goes away with its day, like any other spell.
 */

import { addDays, weekday } from './date'
import { freeSlots, getDay, isOpen, prepare } from './state'
import type { Day, GameState, Spell } from './types'

const repeatsOn = (spell: Spell, date: string) => isOpen(spell) && spell.repeat.includes(weekday(date))

/** When the spell was last planned for, so "After dinner" doesn't have to be typed again. */
function lastCue(state: GameState, spell: Spell, date: string): string {
  const day = Object.keys(state.days).filter((d) => d < date && state.days[d].items.some((i) => i.spellId === spell.id)).sort().pop()
  return (day && state.days[day].items.find((i) => i.spellId === spell.id)?.cue) || spell.cue
}

/** Changes a day's plan. On a rest day that is what it set aside, so repeats only show if the rest is undone. */
function onPlan(state: GameState, date: string, change: (state: GameState) => GameState): GameState {
  const day = getDay(state, date)
  if (!day.rest) return change(state)
  const put = (s: GameState, d: Day): GameState => ({ ...s, days: { ...s.days, [date]: d } })
  const changed = change(put(state, { ...day, items: day.rest.aside, rest: undefined }))
  return put(state, { ...day, rest: { aside: getDay(changed, date).items } })
}

function place(state: GameState, date: string, spell: Spell): GameState {
  const next = prepare(state, date, spell.id)
  if (next === state) return state
  const cue = lastCue(state, spell, date)
  const day = getDay(next, date)
  const items = day.items.map((i) => (i.spellId === spell.id ? { ...i, cue, repeat: true } : i))
  return { ...next, days: { ...next.days, [date]: { ...day, items } } }
}

/** Prepares what repeats on a date, as far as the slots go. What is already there stays. */
export const fillRepeats = (state: GameState, date: string): GameState =>
  state.spells.filter((s) => repeatsOn(s, date)).reduce((next, spell) => onPlan(next, date, (s) => place(s, date, spell)), state)

/** Changes a spell's weekdays. It counts from tomorrow, so today stays as the player left it. */
export function setRepeat(state: GameState, spellId: string, weekdays: number[]): GameState {
  const before = state.spells.find((s) => s.id === spellId)
  if (!before) return state
  const spell = { ...before, repeat: [...new Set(weekdays)].filter((d) => d >= 0 && d <= 6).sort() }
  const next = { ...state, spells: state.spells.map((s) => (s.id === spellId ? spell : s)) }
  const tomorrow = addDays(state.today, 1)
  // Only a change to tomorrow's weekday matters there, so one taken off stays off.
  if (repeatsOn(before, tomorrow) === repeatsOn(spell, tomorrow)) return next
  if (repeatsOn(spell, tomorrow)) return onPlan(next, tomorrow, (s) => place(s, tomorrow, spell))
  return onPlan(next, tomorrow, (s) => {
    const day = getDay(s, tomorrow)
    const items = day.items.filter((i) => i.spellId !== spellId || !i.repeat)
    return { ...s, days: { ...s.days, [tomorrow]: { ...day, items } } }
  })
}

/** Whether tomorrow is a day for it but every slot is taken by something else. */
export function noRoomTomorrow(state: GameState, spell: Spell): boolean {
  const tomorrow = addDays(state.today, 1)
  return repeatsOn(spell, tomorrow) && freeSlots(state, tomorrow) === 0 && !getDay(state, tomorrow).items.some((i) => i.spellId === spell.id)
}
