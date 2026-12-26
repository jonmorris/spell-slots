import { describe, expect, it } from 'vitest'
import { lastPassed, milestoneReached, milestoneText } from './milestones'
import { emptyDay, getDay, initialState, reducer } from './state'
import { hydrate } from './storage'
import type { GameState, Item } from './types'

const NOW = new Date(2026, 2, 1, 12).getTime()

const done = (id: string): Item => ({ id, spellId: 'a', name: 'Walk', cue: '', target: null, tier: null, done: true, doneAt: null })

/** So many spells on so many earlier days, with gaps between them, and one more prepared today. */
function played(days: number, each: number): GameState {
  let s = initialState(NOW)
  const earlier = Array.from({ length: days }, (_, i) => {
    const date = new Date(Date.UTC(2020, 0, 1 + i * 3)).toISOString().slice(0, 10)
    return [date, { ...emptyDay(date), items: Array.from({ length: each }, (_, n) => done(`${date}-${n}`)) }] as const
  })
  s = { ...s, days: { ...Object.fromEntries(earlier), ...s.days } }
  s = reducer(s, { type: 'addSpell', spell: { name: 'Read' } })
  return reducer(s, { type: 'prepare', date: s.today, spellId: s.spells[0].id })
}
const cast = (s: GameState) => reducer(s, { type: 'toggleItem', itemId: getDay(s, s.today).items[0].id })
const close = (s: GameState) => reducer(s, { type: 'closeMilestone', milestone: milestoneReached(s)! })

describe('milestones', () => {
  it('waits from the cast that passes it until it is closed', () => {
    const before = played(3, 3)
    expect(milestoneReached(before)).toBeNull()
    const after = cast(before)
    expect(milestoneReached(after)).toEqual({ kind: 'spells', at: 10 })
    expect(milestoneReached(hydrate(JSON.parse(JSON.stringify(after)), NOW))).toEqual({ kind: 'spells', at: 10 })
    expect(milestoneReached(close(after))).toBeNull()
  })

  it('goes with an undo, and never comes twice once closed', () => {
    const after = cast(played(3, 3))
    expect(milestoneReached(cast(after))).toBeNull()
    expect(milestoneReached(cast(cast(close(after))))).toBeNull()
  })

  it('counts days whatever is between them, and shows one at a time', () => {
    const s = cast({ ...played(6, 4), milestones: { spells: 10, days: 0 } })
    expect(milestoneReached(s)).toEqual({ kind: 'days', at: 7 })
    expect(milestoneReached(close(s))).toEqual({ kind: 'spells', at: 25 })
    expect(milestoneReached(close(close(s)))).toBeNull()
  })

  it('leaves out cantrips and other things that need no slot', () => {
    const s = played(3, 3)
    const day = getDay(s, s.today)
    const extras = [{ id: 'x', name: 'Buy a gift', spellId: null }]
    const cantrips = [{ cantripId: 'water', name: 'Drink water', done: true, doneAt: null, times: 9 }]
    expect(milestoneReached({ ...s, days: { ...s.days, [s.today]: { ...day, extras, cantrips } } })).toBeNull()
  })

  it('says nothing about what an older save already passed', () => {
    const { milestones: _, ...old } = played(40, 3)
    const s = hydrate(JSON.parse(JSON.stringify(old)), NOW)
    expect(s.milestones).toEqual({ spells: 100, days: 30 })
    expect(milestoneReached(s)).toBeNull()
  })

  it('goes on after the last number listed', () => {
    expect([9, 10, 99, 600, 1999, 2000, 3100].map((n) => lastPassed('spells', n))).toEqual([0, 10, 50, 500, 1000, 2000, 3000])
    expect([6, 7, 364, 365, 729, 730].map((n) => lastPassed('days', n))).toEqual([0, 7, 200, 365, 365, 730])
  })

  it('says which one it is', () => {
    expect(milestoneText({ kind: 'spells', at: 1000 }).title).toBe('Your 1,000th spell')
    expect(milestoneText({ kind: 'days', at: 100 }).title).toBe('100 days of magic')
    expect(milestoneText({ kind: 'spells', at: 2000 }).line).not.toBe('')
  })
})
