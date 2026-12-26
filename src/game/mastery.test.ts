import { describe, expect, it } from 'vitest'
import { levelInfo } from './config'
import { addDays } from './date'
import { isEligible, masteryProgress, masteryReviews } from './mastery'
import { practiceDates } from './practice'
import { cantripLimit, cantripsFit, castLimit, emptyDay, getDay, initialState, knownCantrips, ownCantrips, makeSpell, reducer, suggestions, type Action } from './state'
import type { GameState, Spell } from './types'

const NOW = new Date(2026, 5, 1, 12).getTime()
const TODAY = '2026-06-01'
const DAY = 24 * 60 * 60 * 1000
const ID = 'read'
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const tomorrow = { type: 'tick' as const, now: NOW + DAY }

/** A spell cast on the days `cast` picks, going back `since` days. */
function practised(since: number, cast: (ago: number) => boolean, extra: Partial<Spell> = {}): GameState {
  const spell = makeSpell({ id: ID, name: 'Read', createdAt: 0, ...extra })
  const base = initialState(NOW)
  const days = { ...base.days }
  for (let ago = since; ago > 0; ago--) {
    const date = addDays(TODAY, -ago)
    const done = cast(ago)
    days[date] = {
      ...emptyDay(date),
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

  it('needs 20 completions, and not 19', () => {
    expect(eligible(practised(40, (ago) => ago > 20))).toBe(true)
    expect(eligible(practised(40, (ago) => ago > 21))).toBe(false)
  })

  it('never counts days it was not done, prepared or not', () => {
    const s = practised(60, (ago) => ago > 40)
    const skipped = { id: 'x', spellId: ID, name: 'Read', cue: '', target: null, tier: null, done: false, doneAt: null }
    const days = { ...s.days, [addDays(TODAY, -3)]: { ...emptyDay(addDays(TODAY, -3)), items: [skipped] } }
    expect(masteryProgress({ ...s, days }, ID)).toEqual({ historyDays: 60, completed: 20 })
    expect(eligible({ ...s, days })).toBe(true)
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

  it('counts each day it is done, apart from XP, and undo takes it back', () => {
    const s = ready()
    const points = (x: GameState) => practiceDates(x, ID).length
    const done = castToday(s)
    expect([points(s), points(done)]).toEqual([40, 41])
    const undone = run(done, { type: 'toggleItem', itemId: getDay(done, TODAY).items[0].id })
    expect(points(undone)).toBe(40)
    expect(undone.xp).toBe(s.xp)
  })
})

describe('learning a cantrip', () => {
  it('needs eligibility, and a stated minimum', () => {
    expect(knownCantrips(run(practised(29, () => true), learn))).toHaveLength(0)
    expect(knownCantrips(run(ready(), { ...learn, minimum: '  ' } as Action))).toHaveLength(0)
    expect(knownCantrips(run(ready(), learn)).map((c) => c.cantripId)).toEqual([ID])
  })

  it('moves today from spells to cantrips, keeping the ID and history', () => {
    const before = run(ready(), { type: 'prepare', date: TODAY, spellId: ID })
    const s = run(before, learn)
    expect(getDay(s, TODAY)).toMatchObject({ items: [], cantrips: [{ cantripId: ID, done: false }] })
    expect(practiceDates(s, ID)).toEqual(practiceDates(before, ID))
    expect(Object.values(suggestions(s, TODAY)).flat()).toEqual([])
    expect(getDay(run(s, { type: 'prepare', date: TODAY, spellId: ID }), TODAY).items).toEqual([])
  })

  it('never counts one occurrence twice when today is already cast', () => {
    let s = run(castToday(ready()), learn)
    expect(getDay(s, TODAY).cantrips).toEqual([])
    expect(masteryProgress(s, ID).completed).toBe(41)
    s = run(s, tomorrow)
    expect(getDay(s, s.today)).toMatchObject({ cantrips: [{ cantripId: ID }] })
  })

  it('turns back into the same spell, even after today was done as a cantrip', () => {
    let s = run(ready(), learn, { type: 'toggleCantrip', cantripId: ID }, { type: 'unenroll', cantripId: ID })
    expect(spellOf(s).learned).toBeNull()
    expect(masteryProgress(s, ID).completed).toBe(41)
    expect(getDay(run(s, { type: 'prepare', date: TODAY, spellId: ID }), TODAY).items).toEqual([])
    s = run(s, tomorrow)
    expect(getDay(s, s.today)).toMatchObject({ cantrips: [] })
    expect(practiceDates(s, ID)).toHaveLength(41)
    expect(masteryReviews(s)).toEqual([])
  })

  it('starts as once a day, whatever it was set to before', () => {
    expect(castLimit(run(ready(), learn), ID)).toBe(1)
    expect(castLimit(run(ready(), { type: 'setCastLimit', cantripId: ID, limit: 4 }, learn), ID)).toBe(1)
  })

  it('stays a cantrip while it is turned off, and comes back on', () => {
    let s = run(ready(), learn, { type: 'unenroll', cantripId: ID, keep: true })
    expect(spellOf(s).learned).not.toBeNull()
    expect(knownCantrips(s)).toEqual([])
    expect(ownCantrips(s)).toMatchObject([{ id: ID, on: false }])
    s = run(s, { type: 'enroll', cantripId: ID })
    expect(knownCantrips(s).map((c) => c.cantripId)).toEqual([ID])
  })

  it('gives the first learned one a place of its own, and only while it is on', () => {
    const three = run(ready(), ...['bed', 'counters', 'stretch'].map((cantripId): Action => ({ type: 'enroll', cantripId })))
    expect(cantripLimit(three)).toBe(3)
    const s = run(three, learn)
    expect([knownCantrips(s).length, cantripLimit(s)]).toEqual([4, 4])
    expect(knownCantrips(run(s, { type: 'enroll', cantripId: 'water' }))).toHaveLength(4)
    // Turned off, its place goes with it, and nothing else can take it.
    const off = run(s, { type: 'unenroll', cantripId: ID, keep: true })
    expect(cantripLimit(off)).toBe(3)
    expect(cantripsFit(off, ['bed', 'counters', 'stretch', 'water'])).toBe(false)
    expect(knownCantrips(run(off, { type: 'enroll', cantripId: 'water' }))).toHaveLength(3)
    expect(knownCantrips(run(off, { type: 'enroll', cantripId: ID }))).toHaveLength(4)
  })

  /** Three cantrips and one already learned from another spell. */
  const crowded = () => {
    const s = run(ready(), { type: 'addSpell', id: 'other', spell: { name: 'Other', eligibleOn: TODAY } })
    return run(s, { type: 'learnCantrip', spellId: 'other', minimum: 'One' }, ...['bed', 'counters', 'stretch'].map((cantripId): Action => ({ type: 'enroll', cantripId })))
  }

  it('exchanges with a known cantrip when the list is full', () => {
    const full = crowded()
    expect(knownCantrips(run(full, learn))).toHaveLength(4)
    expect(spellOf(run(full, learn)).learned).toBeNull()
    const swapped = run(full, { ...learn, replace: 'bed' } as Action)
    expect(knownCantrips(swapped).map((c) => c.cantripId)).toEqual(['other', 'counters', 'stretch', ID])
  })

  it('saves the eligibility until there is room, however long that takes', () => {
    let s = run(crowded(), { type: 'saveMastery', spellId: ID })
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
