import { describe, expect, it } from 'vitest'
import { HIGHER, SPELLS, RETIRED_CANTRIPS, CANTRIPS, TREE } from './catalog'
import { VARIATIONS } from './interests'
import { masteryProgress } from './mastery'
import { freeSlots, getDay, initialState, moveUpPlace, reducer, type Action } from './state'
import { addDays } from './date'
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
      expect(TREE.some((s) => s.id === e.needs.spell)).toBe(true)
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
    expect(five.xp - four.xp).toBe(15)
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

describe('saying you can already do it', () => {
  const ready = (catalogId: string): Action => ({ type: 'sayReady', catalogId })
  const pays = (s: GameState, id: string) => cast(s, id).xp - s.xp

  it('opens and adds a harder spell, and what it skips, for good', () => {
    const s = run(begin(), ready('run'))
    expect(s.spells.map((x) => x.name)).toEqual(['Walk 10 minutes', 'Run for 20 minutes'])
    expect([isEarned(s, 'run-5'), isEarned(s, 'run'), offeredTier(s)]).toEqual([true, true, null])
    const saved = hydrate(JSON.parse(JSON.stringify(s)), NOW)
    expect(isEarned(run(cast(saved, 'run'), { type: 'tick', now: NOW }), 'run')).toBe(true)
  })

  it('pays what climbing there would have, so saying it is never worth more', () => {
    let s = run(begin(), ready('walk-40'))
    const got: number[] = []
    for (let day = 0; day < 16; day++) {
      if (day > 0) s = nextDay(s)
      s = run(s, { type: 'addSpell', spell: { name: `Other ${day}` }, prepare: s.today })
      got.push(pays(s, 'walk-40'))
      s = cast(s, 'walk-40')
    }
    expect(got).toEqual([...Array(5).fill(10), ...Array(10).fill(12), 15])
  })

  it('needs the book to be open first, and does nothing for a spell that is not harder', () => {
    const s = begin()
    expect(run(s, ready('laps-40'))).toEqual(s)
    expect(run(s, ready('walk'))).toEqual(s)
    const open = run(s, { type: 'openBook', bookId: 'endurance' }, ready('laps-40'))
    expect(byCatalog(open, 'laps-40').name).toBe('Swim laps for 40 minutes')
    expect(pays(run(open, { type: 'addSpell', spell: { name: 'Other' }, prepare: open.today }), 'laps-40')).toBe(12)
  })
})

describe('an older save', () => {
  const earnedBefore = (s: GameState, catalogId: string): GameState => ({ ...s, earned: [...s.earned, { catalogId, on: '2026-05-01', answered: false }] })

  it('keeps a spell open that was earned before it moved to a book, and still offers others', () => {
    const s = earnedBefore(castDays(begin(), 'walk', 5), 'room')
    const first = { ...s, earned: [...s.earned].reverse() }
    expect(offeredTier(first)?.id).toBe('walk-20')
    expect(tiersToAdd(first).map((e) => e.id)).toContain('room')
    expect(byCatalog(run(first, { type: 'addFromBook', catalogId: 'room' }), 'room').name).toBe('Clear out a whole room')
  })

  it('never offers a spell easier than one they have', () => {
    const runner = run(begin(), { type: 'openBook', bookId: 'endurance' })
    const spell = { ...runner.spells[0], id: 'runner', catalogId: 'run', name: 'Run for 20 minutes' }
    const s = castDays({ ...runner, spells: [spell] }, 'run', 5)
    expect(isEarned(s, 'run-5')).toBe(true)
    expect(offeredTier(s)).toBeNull()
    const ready = run(castDays(begin(), 'walk', 5), { type: 'sayReady', catalogId: 'walk-40' })
    expect(offeredTier(ready)).toBeNull()
  })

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

describe('moving up', () => {
  const tomorrow = (s: GameState) => addDays(s.today, 1)
  const names = (s: GameState) => getDay(s, tomorrow(s)).items.map((i) => i.name)
  const up: Action = { type: 'moveUp', catalogId: 'walk-20' }

  it('prepares the harder spell for tomorrow and keeps both', () => {
    const s = castDays(begin(), 'walk', 5)
    expect(moveUpPlace(s, 'walk-20')).toBe('free')
    const moved = run(s, up)
    expect(names(moved)).toEqual(['Walk 20 minutes'])
    expect(moved.spells.map((x) => x.name)).toEqual(['Walk 10 minutes', 'Walk 20 minutes'])
    expect(offeredTier(moved)).toBeNull()
  })

  it('takes the place of the easier one, even when tomorrow is full', () => {
    let s = castDays(begin(), 'walk', 5)
    s = run(s, { type: 'prepare', date: tomorrow(s), spellId: byCatalog(s, 'walk').id })
    s = run(s, { type: 'setCue', date: tomorrow(s), itemId: getDay(s, tomorrow(s)).items[0].id, cue: 'After lunch' })
    for (let i = 0; freeSlots(s, tomorrow(s)) > 0; i++) s = run(s, { type: 'addSpell', prepare: tomorrow(s), spell: { name: `Other ${i}` } })
    const before = names(s)
    expect(moveUpPlace(s, 'walk-20')).toBe('swap')
    const moved = run(s, up)
    expect(names(moved)).toEqual(['Walk 20 minutes', ...before.slice(1)])
    expect(getDay(moved, tomorrow(moved)).items[0].cue).toBe('After lunch')
  })

  it('only adds it when tomorrow is full of other things', () => {
    let s = castDays(begin(), 'walk', 5)
    for (let i = 0; freeSlots(s, tomorrow(s)) > 0; i++) s = run(s, { type: 'addSpell', prepare: tomorrow(s), spell: { name: `Other ${i}` } })
    const before = names(s)
    expect(moveUpPlace(s, 'walk-20')).toBe('full')
    const moved = run(s, up)
    expect(names(moved)).toEqual(before)
    expect(byCatalog(moved, 'walk-20')).toBeDefined()
  })

  it('counts days from before a spell was taken out and added again', () => {
    let s = castDays(begin(), 'walk', 3)
    s = run(s, { type: 'updateSpell', id: byCatalog(s, 'walk').id, patch: { archived: true } }, { type: 'addFromBook', catalogId: 'walk' })
    s = cast(nextDay(cast(nextDay(s), 'walk')), 'walk')
    expect(offeredTier(s)?.id).toBe('walk-20')
    s = run(s, up)
    // Taking the harder one out is an answer too, so it isn't asked again.
    s = run(s, { type: 'updateSpell', id: byCatalog(s, 'walk-20').id, patch: { archived: true } })
    expect(offeredTier(nextDay(s))).toBeNull()
  })

  it('can be reached from the debug button without giving XP', () => {
    const s = run(begin(), { type: 'debugEarnTier' })
    expect([offeredTier(s)?.id, s.xp]).toEqual(['walk-20', 80])
    expect(offeredTier(run(s, up, { type: 'debugEarnTier' }))?.id).toBe('walk-40')
    expect(offeredTier(run(initialState(NOW), { type: 'debugEarnTier' }))).not.toBeNull()
  })
})
