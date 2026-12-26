import { describe, expect, it } from 'vitest'
import { isWhole } from './backup'
import { cheerFor, inAll, nearTier, PLAIN, WARD, WEEK } from './cheers'
import { addDays } from './date'
import { emptyDay, getDay, initialState, makeSpell, reducer } from './state'
import type { GameState, Item, Spell } from './types'

// A Saturday, so the whole week is behind it.
const NOW = new Date(2026, 2, 7, 12).getTime()

const item = (id: string, spell: Spell, done = true): Item => ({
  id, spellId: spell.id, name: spell.name, cue: '', target: null, tier: null, done, doneAt: null, ...(spell.ward ? { ward: true } : {}),
})

/** One spell done on each of these days, counted back from today, and today still to cast under `id`. */
function after(daysAgo: number[], spell: Partial<Spell> = {}, id = 'x'): GameState {
  const start = initialState(NOW)
  const s = makeSpell({ name: 'Read', ...spell })
  const days = Object.fromEntries(daysAgo.map((n) => {
    const date = addDays(start.today, -n)
    return [date, { ...emptyDay(date), items: [item(`d${n}`, s)] }]
  }))
  return { ...start, spells: [s], days: { ...days, [start.today]: { ...emptyDay(start.today), items: [item(id, s, false)] } } }
}
const today = (s: GameState) => getDay(s, s.today).items[0]
const cast = (s: GameState) => reducer(s, { type: 'toggleItem', itemId: today(s).id })
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const ids = range(1, 400).map((n) => `item-${n}`)

describe('kind words after casting', () => {
  it('keeps every line to three words', () => {
    for (const line of [...PLAIN, ...WARD, ...Object.values(WEEK).flat(), inAll(100), nearTier(3)])
      expect(line.split(' ').length, line).toBeLessThanOrEqual(3)
  })

  it('says nothing after most casts', () => {
    const said = ids.map((id) => today(cast(after([], {}, id))).cheer).filter(Boolean)
    expect(said.length).toBeGreaterThan(40)
    expect(said.length).toBeLessThan(120)
    expect(new Set(said).size).toBe(PLAIN.length)
  })

  it('goes with an undo, and casting again says the same', () => {
    const s = cast(after([1, 2]))
    expect(WEEK[3]).toContain(today(s).cheer)
    const undone = cast(s)
    expect(today(undone).cheer).toBeUndefined()
    expect(today(cast(undone)).cheer).toBe(today(s).cheer)
    expect(isWhole(s)).toBe(true)
  })

  it('counts only days done this week, whatever was skipped', () => {
    expect(WEEK[3]).toContain(today(cast(after([2, 5]))).cheer)
    expect([...PLAIN, undefined]).toContain(today(cast(after([6, 7, 8]))).cheer)
  })

  it('marks a round number of days, and says when a tier is near', () => {
    expect(today(cast(after(range(10, 18)))).cheer).toBe(inAll(10))
    // Tier 2 of the walk takes 5 days.
    expect([nearTier(2), ...WEEK[3]]).toContain(today(cast(after([10, 11], { name: 'Walk 10 minutes', catalogId: 'walk' }))).cheer)
    expect(today(cast(after([10, 11], { name: 'Walk 10 minutes', catalogId: 'walk' }))).cheer).toBe(nearTier(2))
  })

  it('has one line a day, and rests it for two weeks', () => {
    const s = after([1, 2])
    const other = { ...item('other', makeSpell({ name: 'Cook' })), cheer: 'Well done' }
    const day = getDay(s, s.today)
    expect(today(cast({ ...s, days: { ...s.days, [s.today]: { ...day, items: [...day.items, other] } } })).cheer).toBeUndefined()

    const yesterday = getDay(s, addDays(s.today, -1))
    const heard = (cheer: string) => today(cast({ ...s, days: { ...s.days, [yesterday.date]: { ...yesterday, items: [{ ...yesterday.items[0], cheer }] } } })).cheer
    expect(heard(WEEK[3][0])).toBe(WEEK[3][1])
    expect(heard(WEEK[3][1])).toBe(WEEK[3][0])
  })

  it('never counts days for a ward', () => {
    for (const id of ids) {
      const s = after(range(1, 9), { name: 'No sugar', ward: true }, id)
      expect([...WARD, undefined]).toContain(cheerFor(s, today(s)))
    }
  })
})
