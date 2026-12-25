import { describe, expect, it } from 'vitest'
import { HIGHER, SPELLS, RETIRED_CANTRIPS, CANTRIPS } from './catalog'
import { VARIATIONS } from './interests'
import { masteryProgress } from './mastery'
import { getDay, initialState, reducer, type Action } from './state'
import { hydrate } from './storage'
import { daysTowards, isEarned, offeredTier, tierOf, tiersToAdd } from './tiers'
import type { GameState } from './types'

const NOW = new Date(2026, 5, 1, 12).getTime()
const DAY = 24 * 60 * 60 * 1000
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const byCatalog = (s: GameState, id: string) => s.spells.find((x) => x.catalogId === id)!
const entry = (id: string) => HIGHER.find((e) => e.id === id)!
const start = () => run({ ...initialState(NOW), level: 3, xp: 80 }, { type: 'addFromBook', catalogId: 'walk' })

let clock = 0
const nextDay = (s: GameState, days = 1) => run(s, { type: 'tick', now: NOW + (clock += days) * DAY })
function cast(s: GameState, catalogId: string): GameState {
  const spellId = byCatalog(s, catalogId).id
  const ready = run(s, { type: 'prepare', date: s.today, spellId })
  return run(ready, { type: 'toggleItem', itemId: getDay(ready, s.today).items.find((i) => i.spellId === spellId)!.id })
}
/** Casts on this many days, `gap` days apart, ending on the last one. */
function castDays(s: GameState, catalogId: string, days: number, gap = 1): GameState {
  for (let i = 0; i < days; i++) s = cast(i === 0 ? s : nextDay(s, gap), catalogId)
  return s
}
const begin = () => {
  clock = 0
  return start()
}

describe('the catalog', () => {
  it('has unique ids, and every tier follows a spell that exists', () => {
    const ids = [...SPELLS, ...HIGHER, ...VARIATIONS, ...CANTRIPS, ...RETIRED_CANTRIPS].map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const e of HIGHER) {
      expect([...SPELLS, ...HIGHER].some((s) => s.id === e.needs.spell)).toBe(true)
      expect(e.needs.times).toBe({ 2: 5, 3: 10 }[tierOf(e.id)])
    }
  })
})

describe('earning a tier', () => {
  it('takes five days, not four, however far apart', () => {
    const four = castDays(begin(), 'walk', 4, 9)
    expect(isEarned(four, 'walk-20')).toBe(false)
    expect(run(four, { type: 'addFromBook', catalogId: 'walk-20' }).spells).toHaveLength(1)
    const five = cast(nextDay(four, 9), 'walk')
    expect(offeredTier(five)?.id).toBe('walk-20')
    expect(five.xp - four.xp).toBe(10)
  })

  it('is taken back by undoing the cast that earned it, but not on a later day', () => {
    const s = castDays(begin(), 'walk', 5)
    const item = getDay(s, s.today).items[0]
    expect(isEarned(run(s, { type: 'toggleItem', itemId: item.id }), 'walk-20')).toBe(false)
    expect(isEarned(run(nextDay(s), { type: 'deleteSpell', id: item.spellId }), 'walk-20')).toBe(true)
  })

  it('survives deleting the spell below on the same day', () => {
    const s = castDays(begin(), 'walk', 5)
    const gone = run(s, { type: 'deleteSpell', id: byCatalog(s, 'walk').id })
    expect(run(gone, { type: 'addFromBook', catalogId: 'walk-20' }).spells.map((x) => x.name)).toEqual(['Walk 20 minutes'])
  })

  it('keeps both spells once added, and asks once', () => {
    const s = castDays(begin(), 'walk', 5)
    const added = run(s, { type: 'addFromBook', catalogId: 'walk-20' })
    expect(added.spells.map((x) => x.name)).toEqual(['Walk 10 minutes', 'Walk 20 minutes'])
    expect(offeredTier(added)).toBeNull()
    const later = run(s, { type: 'declineTier', catalogId: 'walk-20' })
    expect(offeredTier(later)).toBeNull()
    expect(tiersToAdd(later).map((e) => e.id)).toEqual(['walk-20'])
  })

  it('needs ten days of tier 2 for tier 3', () => {
    let s = run(castDays(begin(), 'walk', 5), { type: 'addFromBook', catalogId: 'walk-20' })
    s = castDays(nextDay(s), 'walk-20', 9)
    expect(isEarned(s, 'walk-40')).toBe(false)
    s = castDays(nextDay(s), 'walk', 3)
    expect(isEarned(s, 'walk-40')).toBe(false)
    expect(isEarned(cast(nextDay(s), 'walk-20'), 'walk-40')).toBe(true)
  })

  it('counts a higher tier as practice for the lower one, once a day', () => {
    let s = run(castDays(begin(), 'walk', 5), { type: 'addFromBook', catalogId: 'walk-20' })
    s = cast(s, 'walk-20')
    expect(masteryProgress(s, byCatalog(s, 'walk').id).completed).toBe(5)
    s = cast(nextDay(s), 'walk-20')
    expect(masteryProgress(s, byCatalog(s, 'walk').id).completed).toBe(6)
    expect(masteryProgress(s, byCatalog(s, 'walk-20').id).completed).toBe(2)
  })
})

describe('an older save', () => {
  it('earns what was already done', () => {
    const { earned: _, ...old } = JSON.parse(JSON.stringify(castDays(begin(), 'walk', 6)))
    const s = run(hydrate(old, NOW + clock * DAY), { type: 'tick', now: NOW + clock * DAY })
    expect(offeredTier(s)?.id).toBe('walk-20')
  })

  it('treats a walk already named 20 minutes as tier 2', () => {
    const old = castDays(begin(), 'walk', 3)
    old.spells[0].name = 'Walk 20 minutes'
    const s = hydrate(JSON.parse(JSON.stringify(old)), NOW + clock * DAY)
    expect(s.spells[0].catalogId).toBe('walk-20')
    expect(daysTowards(s, entry('walk-40'))).toBe(3)
  })
})

it('gives saved lifting spells their new names, but not ones the player renamed or already did', () => {
  const old = 'Do a 10-minute beginner workout'
  const s = run(initialState(NOW), { type: 'addFromBook', catalogId: 'lift' }, { type: 'addFromBook', catalogId: 'squats' })
  const [lift, squats] = s.spells
  const item = (id: string, done: boolean) => ({ id, spellId: lift.id, name: old, cue: '', target: null, tier: null, done, doneAt: null })
  const saved = {
    ...s,
    spells: [{ ...lift, name: old }, { ...squats, name: 'My squats' }],
    days: { ...s.days, [s.today]: { ...getDay(s, s.today), items: [item('a', true), item('b', false)] } },
  }
  const now = hydrate(JSON.parse(JSON.stringify(saved)), NOW)
  expect(now.spells.map((x) => [x.catalogId, x.name])).toEqual([['lift', 'Do a beginner workout'], ['squats', 'My squats']])
  expect(getDay(now, now.today).items.map((i) => i.name)).toEqual([old, 'Do a beginner workout'])
})
