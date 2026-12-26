import type { GameState } from './types'

/* On trial: a small announcement when a total passes a round number. See docs/DECISIONS.md,
   "Milestones". Neither total looks at the days between, so a missed day costs nothing. */

export type MilestoneKind = 'spells' | 'days'

export interface ReachedMilestone {
  kind: MilestoneKind
  at: number
}

const isDone = (i: { done: boolean }) => i.done

const KINDS: Record<MilestoneKind, {
  at: number[]
  /** After the last of those, one more each time this many are added. */
  every: number
  count: (state: GameState) => number
}> = {
  /** Wards held count, because a ward is a spell. */
  spells: {
    at: [10, 25, 50, 100, 250, 500, 1000],
    every: 1000,
    count: (state) => Object.values(state.days).reduce((sum, d) => sum + d.items.filter(isDone).length, 0),
  },
  /** Days with a spell cast or a ward held, in a row or not. */
  days: {
    at: [7, 30, 100, 200, 365],
    every: 365,
    count: (state) => Object.values(state.days).filter((d) => d.items.some(isDone)).length,
  },
}

/** The highest milestone at or below a count, or 0. */
export function lastPassed(kind: MilestoneKind, count: number): number {
  const { at, every } = KINDS[kind]
  return Math.max(0, ...at.filter((n) => count >= n), count >= at[at.length - 1] ? Math.floor(count / every) * every : 0)
}

const passed = (state: GameState, kind: MilestoneKind) => lastPassed(kind, KINDS[kind].count(state))

/** The milestone waiting to be seen. It waits until it is closed, and an undo takes it back. */
export function milestoneReached(state: GameState): ReachedMilestone | null {
  for (const kind of ['days', 'spells'] as const) {
    const at = passed(state, kind)
    if (at > state.milestones[kind]) return { kind, at }
  }
  return null
}

/** Marks one as seen, so undoing a cast and casting again doesn't bring it back. */
export function closeMilestone(state: GameState, { kind, at }: ReachedMilestone): GameState {
  return at > state.milestones[kind] ? { ...state, milestones: { ...state.milestones, [kind]: at } } : state
}

/** For a save from before there were milestones: what it already passed isn't news. */
export const milestonesPassed = (state: GameState): GameState['milestones'] => ({
  spells: passed(state, 'spells'),
  days: passed(state, 'days'),
})

const SPELL_LINES: Record<number, string> = {
  10: 'The first pages are full.',
  25: 'Your spellbook opens easily now.',
  50: 'The pages are getting nicely worn.',
  100: 'A hundred slots, all well spent.',
  250: 'That spellbook is getting heavy.',
  500: 'You could fill a shelf with these.',
  1000: 'One slot at a time, and here you are.',
}

const ordinal = (n: number) => {
  const ending = { one: 'st', two: 'nd', few: 'rd' }[new Intl.PluralRules('en', { type: 'ordinal' }).select(n) as string] ?? 'th'
  return `${n.toLocaleString()}${ending}`
}

export function milestoneText({ kind, at }: ReachedMilestone): { title: string; line: string } {
  return kind === 'days'
    ? { title: `${at.toLocaleString()} days of magic`, line: 'Every day you cast a spell counts, in a row or not.' }
    : { title: `Your ${ordinal(at)} spell`, line: SPELL_LINES[at] ?? 'Your spellbook has room for more.' }
}
