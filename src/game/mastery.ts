import { abilityOn } from './abilities'
import { levelInfo } from './config'
import { daysBetween } from './date'
import { datesWithHigher } from './tiers'
import type { GameState, MasteryAnswer, Spell } from './types'

/** Both have to be met before a spell is put up for review. Only what was done counts, never what wasn't. */
export const MASTERY = { historyDays: 30, completed: 20 }

/** Days before the question comes back after each answer. */
export const ASK_AGAIN: Record<MasteryAnswer, number> = { keep: 90, adjust: 30, later: 14 }

export interface Progress {
  /** Days since it was first done. */
  historyDays: number
  /** Dates it was done on, at its own tier or a higher one. One date counts once. */
  completed: number
}

export function masteryProgress(state: GameState, id: string): Progress {
  const dates = datesWithHigher(state, id)
  return { historyDays: dates.length > 0 ? daysBetween(dates[0], state.today) : 0, completed: dates.length }
}

export function isPractised(state: GameState, id: string): boolean {
  const { historyDays, completed } = masteryProgress(state, id)
  return historyDays >= MASTERY.historyDays && completed >= MASTERY.completed
}

export const isEligible = (state: GameState, spell: Spell) =>
  !spell.archived &&
  !spell.learned &&
  !spell.goal &&
  // Turning a ward into a cantrip is an idea for later. Its days are counted, so nothing is lost by waiting.
  !spell.ward &&
  (spell.eligibleOn !== null || isPractised(state, spell.id))

/** Whether an activity counts as mastered: the player's own judgment, or steady practice. */
export function isMastered(state: GameState, id: string): boolean {
  const spell = state.spells.find((s) => s.id === id)
  return Boolean(spell?.learned || spell?.eligibleOn) || isPractised(state, id)
}

/** Spells waiting for a review, shown under Progress. */
export function masteryReviews(state: GameState): Spell[] {
  if (!abilityOn(state, 'mastery')) return []
  const full = state.cantrips.filter((e) => e.endsOn === null).length >= levelInfo(state.level).cantrips
  // Saved eligibility waits quietly until there is room.
  return state.spells.filter((s) => !(full && s.eligibleOn) && (s.askAfter === null || s.askAfter <= state.today) && isEligible(state, s))
}
