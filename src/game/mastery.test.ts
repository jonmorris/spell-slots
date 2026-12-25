import { describe, expect, it } from 'vitest'
import { levelInfo } from './config'
import { addDays } from './date'
import { isEligible, masteryProgress, masteryReviews } from './mastery'
import { practiceDates } from './practice'
import { emptyDay, getDay, initialState, knownCantrips, makeSpell, reducer, suggestions, type Action } from './state'
import type { GameState, Spell } from './types'

const NOW = new Date(2026, 5, 1, 12).getTime()
const TODAY = '2026-06-01'
const DAY = 24 * 60 * 60 * 1000
const ID = 'read'
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const tomorrow = { type: 'tick' as const, now: NOW + DAY }

/** A daily spell due every day since `since` days ago, and cast on the days `cast` picks. */
function practised(since: number, cast: (ago: number) => boolean, extra: Partial<Spell> = {}): GameState {
  const spell = makeSpell({ id: ID, name: 'Read', recurrence: { kind: 'daily' }, createdAt: 0, ...extra })
  const base = initialState(NOW)
  const days = { ...base.days }
  for (let ago = since; ago > 0; ago--) {
    const date = addDays(TODAY, -ago)
    const done = cast(ago)
    days[date] = {
      ...emptyDay(date),
      routines: [{ spellId: ID, name: 'Read', done, doneAt: null }],
      items: done
        ? [{ id: `i${ago}`, spellId: ID, name: 'Read', cue: '', target: null, tier: null, done, doneAt: null }]
        : [],
    }
  }
  const state = { ...base, spells: [spell], days, level: 7, xp: levelInfo(7).xp, enrolledOn: addDays(TODAY, -since) }
  return run(state, { type: 'setAbility', id: 'mastery', on: true }, { type: 'tick', now: NOW })
}
const spellOf = (s: GameState) => s.spells.find((x) => x.id === ID)!
const eligible = (s: GameState) => isEligible(s, spellOf(s))
const ready = () => practised(40, () => true)
const learn: Action = { type: 'learnCantrip', spellId: ID, minimum: 'Read one page' }
const castToday = (s: GameState) => {
  const prepared = run(s, { type: 'prepare', date: s.today, spellId: ID })
  return run(prepared, { type: 'toggleItem', itemId: getDay(prepared, s.today).items[0].id })
}

describe('eligibility', () => {
  it('needs 30 days of history, and not 29', () => {
    expect(eligible(practised(30, () => true))).toBe(true)
    expect(eligible(practised(29, () => true))).toBe(false)
  })

  it('needs 20 completed scheduled occurrences, and not 19', () => {
    // A sparse schedule: one occurrence 40 days ago, then only the most recent n.
    const thin = (n: number) => {
      const s = practised(40, () => true)
      const keep = Object.keys(s.days).filter((d) => d < TODAY).sort().slice(-n)
      const first = addDays(TODAY, -40)
      const days = Object.fromEntries(Object.entries(s.days).filter(([d]) => d === TODAY || keep.includes(d) || d === first))
      return { ...s, days }
    }
    expect(masteryProgress(thin(19), ID).completed).toBe(20)
    expect(eligible(thin(19))).toBe(true)
    expect(eligible(thin(18))).toBe(false)
  })

  it('needs 80% of the last 30 days through yesterday, and not less', () => {
    expect(eligible(practised(60, (ago) => ago > 30 || ago > 6))).toBe(true)
    expect(eligible(practised(60, (ago) => ago > 30 || ago > 7))).toBe(false)
  })

  it('does not count today against the rate until it is over', () => {
    expect(masteryProgress(practised(60, (ago) => ago > 6), ID).recent).toEqual({ done: 24, total: 30 })
  })

  it('needs something scheduled in the last 30 days', () => {
    const s = ready()
    const old = Object.fromEntries(Object.entries(s.days).map(([d, day]) => [d, d >= addDays(TODAY, -30) ? emptyDay(d) : day]))
    expect(eligible({ ...s, days: old })).toBe(false)
  })

  it('counts scheduled practice only', () => {
    const s = ready()
    const days = Object.fromEntries(Object.entries(s.days).map(([d, day]) => [d, { ...day, routines: [] }]))
    expect(eligible({ ...s, days })).toBe(false)
  })
})

describe('the review', () => {
  it('waits for the ability and stays quiet after an answer', () => {
    const s = ready()
    expect(masteryReviews(s).map((x) => x.id)).toEqual([ID])
    expect(masteryReviews(run(s, { type: 'setAbility', id: 'mastery', on: false }))).toEqual([])
    for (const answer of ['keep', 'adjust', 'later'] as const) {
      expect(masteryReviews(run(s, { type: 'answerMastery', spellId: ID, answer }))).toEqual([])
    }
  })

  it('gives one practice point per occurrence, apart from XP, and undo takes it back', () => {
    const s = ready()
    const points = (x: GameState) => practiceDates(x, ID).length
    const done = castToday(s)
    expect([points(s), points(done)]).toEqual([40, 41])
    const undone = run(done, { type: 'toggleItem', itemId: getDay(done, TODAY).items[0].id })
    expect(points(undone)).toBe(40)
    expect(undone.xp).toBe(done.xp)
  })
})

describe('learning a cantrip', () => {
  it('needs eligibility, a stated minimum and a daily or weekly repeat', () => {
    expect(knownCantrips(run(practised(29, () => true), learn))).toHaveLength(0)
    expect(knownCantrips(run(ready(), { ...learn, minimum: '  ' } as Action))).toHaveLength(0)
    const monthly = run(ready(), { type: 'updateSpell', id: ID, patch: { recurrence: { kind: 'monthly', day: 1 } } })
    expect(knownCantrips(run(monthly, learn))).toHaveLength(0)
    expect(knownCantrips(run(ready(), learn)).map((c) => c.cantripId)).toEqual([ID])
  })

  it('moves today from spells to cantrips, keeping the ID and history', () => {
    const before = run(ready(), { type: 'prepare', date: TODAY, spellId: ID })
    const s = run(before, learn)
    expect(getDay(s, TODAY)).toMatchObject({ items: [], routines: [], cantrips: [{ cantripId: ID, done: false }] })
    expect(practiceDates(s, ID)).toEqual(practiceDates(before, ID))
    expect(Object.values(suggestions(s, TODAY)).flat()).toEqual([])
    expect(getDay(run(s, { type: 'prepare', date: TODAY, spellId: ID }), TODAY).items).toEqual([])
  })

  it('never counts one occurrence twice when today is already cast', () => {
    let s = run(castToday(ready()), learn)
    expect(getDay(s, TODAY).cantrips).toEqual([])
    expect(masteryProgress(s, ID).completed).toBe(41)
    s = run(s, tomorrow)
    expect(getDay(s, s.today)).toMatchObject({ routines: [], cantrips: [{ cantripId: ID }] })
  })

  it('turns back into the same spell, even after today was done as a cantrip', () => {
    let s = run(ready(), learn, { type: 'toggleCantrip', cantripId: ID }, { type: 'unenroll', cantripId: ID })
    expect(spellOf(s).learned).toBeNull()
    expect(masteryProgress(s, ID).completed).toBe(41)
    expect(getDay(run(s, { type: 'prepare', date: TODAY, spellId: ID }), TODAY).items).toEqual([])
    s = run(s, tomorrow)
    expect(getDay(s, s.today)).toMatchObject({ routines: [{ spellId: ID }], cantrips: [] })
    expect(practiceDates(s, ID)).toHaveLength(41)
    expect(masteryReviews(s)).toEqual([])
  })

  it('exchanges with a known cantrip when the list is full', () => {
    const full = run(ready(), ...['bed', 'counters', 'stretch'].map((cantripId): Action => ({ type: 'enroll', cantripId })))
    expect(knownCantrips(run(full, learn))).toHaveLength(3)
    expect(spellOf(run(full, learn)).learned).toBeNull()
    const swapped = run(full, { ...learn, replace: 'bed' } as Action)
    expect(knownCantrips(swapped).map((c) => c.cantripId)).toEqual(['counters', 'stretch', ID])
  })

  it('saves the eligibility until there is room, even if the rate drops', () => {
    let s = run(ready(), ...['bed', 'counters', 'stretch'].map((cantripId): Action => ({ type: 'enroll', cantripId })))
    s = run(s, { type: 'saveMastery', spellId: ID })
    expect(masteryReviews(s)).toEqual([])
    s = run(s, { type: 'tick', now: NOW + 20 * DAY }, { type: 'unenroll', cantripId: 'bed' })
    expect(masteryReviews(s).map((x) => x.id)).toEqual([ID])
  })

  it('leaves the cantrip list when the spell is archived or deleted', () => {
    const s = run(ready(), learn)
    expect(knownCantrips(run(s, { type: 'updateSpell', id: ID, patch: { archived: true } }))).toEqual([])
    expect(knownCantrips(run(s, { type: 'deleteSpell', id: ID }))).toEqual([])
  })
})
