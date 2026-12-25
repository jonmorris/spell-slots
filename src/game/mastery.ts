import { abilityOn } from './abilities'
import { levelInfo } from './config'
import { addDays, daysBetween } from './date'
import type { GameState, MasteryAnswer, Spell } from './types'

/** Every threshold has to be met before a spell is put up for review. */
export const MASTERY = { historyDays: 30, completed: 20, rate: 0.8, rateDays: 30 }

/** Days before the question comes back after each answer. */
export const ASK_AGAIN: Record<MasteryAnswer, number> = { keep: 90, adjust: 30, later: 14 }

export interface Progress {
  /** Days from the first scheduled occurrence through yesterday. */
  historyDays: number
  completed: number
  recent: { done: number; total: number }
}

/** Scheduled practice only: a date the activity was due, as a spell or a cantrip, counts once. */
export function masteryProgress(state: GameState, id: string): Progress {
  const from = addDays(state.today, -MASTERY.rateDays)
  let first = state.today
  let completed = 0
  const recent = { done: 0, total: 0 }
  for (const day of Object.values(state.days)) {
    if (day.date > state.today) continue
    const due = [
      ...day.routines.filter((r) => r.spellId === id),
      ...day.cantrips.filter((c) => c.cantripId === id),
    ]
    if (due.length === 0) continue
    const done = due.some((d) => d.done)
    if (day.date < first) first = day.date
    if (done) completed++
    // Today isn't over, so it can't count against the rate yet.
    if (day.date >= from && day.date < state.today) {
      recent.total++
      if (done) recent.done++
    }
  }
  return { historyDays: daysBetween(first, state.today), completed, recent }
}

export function isPractised(state: GameState, id: string): boolean {
  const { historyDays, completed, recent } = masteryProgress(state, id)
  return (
    historyDays >= MASTERY.historyDays &&
    completed >= MASTERY.completed &&
    recent.total > 0 &&
    recent.done / recent.total >= MASTERY.rate
  )
}

/** A cantrip is scheduled by weekday, so only daily and weekly spells can become one. */
export const canBeCantrip = (spell: Spell) => ['daily', 'weekly'].includes(spell.recurrence.kind)

/** Eligibility once saved is kept, even if the recent rate drops. */
export const isEligible = (state: GameState, spell: Spell) =>
  !spell.archived &&
  !spell.learned &&
  !spell.goal &&
  spell.recurrence.kind !== 'none' &&
  (spell.eligibleOn !== null || isPractised(state, spell.id))

/** Whether an activity counts as mastered: the player's own judgment, or steady practice. */
export function isMastered(state: GameState, id: string): boolean {
  const spell = state.spells.find((s) => s.id === id)
  return Boolean(spell?.learned || spell?.eligibleOn) || isPractised(state, id)
}

/** Spells waiting for a review, for the Character screen. */
export function masteryReviews(state: GameState): Spell[] {
  if (!abilityOn(state, 'mastery')) return []
  const full = state.cantrips.filter((e) => e.endsOn === null).length >= levelInfo(state.level).cantrips
  // Saved eligibility waits quietly until there is room.
  return state.spells.filter((s) => !(full && s.eligibleOn) && (s.askAfter === null || s.askAfter <= state.today) && isEligible(state, s))
}
