import { describe, expect, it } from 'vitest'
import { getDay, initialState, reducer, xpLog, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const NOW = new Date(2027, 2, 1, 12).getTime()
const at = (n: number) => new Date(2027, 2, 1 + n, 12).getTime()
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const reload = (state: unknown, now = NOW) => hydrate(JSON.parse(JSON.stringify(state)), now)
const names = (s: GameState) => xpLog(s).days.map((d) => d.entries.map((e) => e.name))
const ALL = 'Did everything you prepared'
const total = (s: GameState) => xpLog(s).days.reduce((sum, d) => sum + d.xp, 0) + xpLog(s).other

const cast = (s: GameState, name: string) => {
  const next = run(s, { type: 'addSpell', spell: { name }, prepare: s.today })
  const item = getDay(next, next.today).items.find((i) => i.name === name)!
  return run(next, { type: 'toggleItem', itemId: item.id })
}

describe('the XP log', () => {
  it('starts empty', () => {
    expect(xpLog(initialState(NOW))).toEqual({ days: [], other: 0 })
  })

  it('lists what gave XP by day, newest first, without the days that gave none', () => {
    let s = run(initialState(NOW), { type: 'enroll', cantripId: 'bed' })
    s = run(cast(s, 'A'), { type: 'toggleCantrip', cantripId: 'bed' }, { type: 'takeSideQuest', name: 'Quest' }, { type: 'toggleSideQuest' })
    s = cast(run(s, { type: 'tick', now: at(3) }), 'B')
    expect(names(s)).toEqual([['B', ALL], ['A', 'Make the bed', 'Quest', ALL]])
    expect(xpLog(s)).toMatchObject({ days: [{ date: '2027-03-04', xp: 15 }, { date: '2027-03-01', xp: 19 }], other: 0 })
    expect(total(s)).toBe(s.xp)
  })

  it('drops what is undone, and has preparing for tomorrow', () => {
    let s = cast(initialState(NOW), 'A')
    s = run(s, { type: 'toggleItem', itemId: getDay(s, s.today).items[0].id })
    expect(names(s)).toEqual([])
    s = run(s, { type: 'prepare', date: '2027-03-02', spellId: s.spells[0].id })
    expect(names(s)).toEqual([['Prepared for tomorrow']])
    expect(total(s)).toBe(s.xp)
  })

  it('keeps XP from the first balance as one amount, and itemizes from the day it moved', () => {
    const old = run(cast(initialState(NOW), 'A'), { type: 'tick', now: at(1) })
    const { balance: _, xpFrom: __, ...saved } = { ...cast(old, 'B'), xp: 130, level: 4 }
    const s = reload(saved, at(1))
    expect(names(s)).toEqual([['B', ALL]])
    expect(xpLog(s).other).toBe(s.xp - 15)
    expect(names(cast(run(s, { type: 'tick', now: at(2) }), 'C'))).toEqual([['C', ALL, 'Three finished days'], ['B', ALL]])
  })

  it('never lists more than was paid, in a save that had already moved', () => {
    const two = cast(run(cast(initialState(NOW), 'A'), { type: 'tick', now: at(1) }), 'B')
    const { xpFrom: _, ...saved } = two
    expect(names(reload(saved, at(1)))).toEqual([['B', ALL], ['A', ALL]])
    const short = reload({ ...saved, xp: 18 }, at(1))
    expect(names(short)).toEqual([['B', ALL]])
    expect(xpLog(short).other).toBe(3)
  })

  it('leaves out days from before the current balance began', () => {
    const then = new Date(2026, 11, 24, 12).getTime()
    const { xpFrom: _, ...saved } = cast(initialState(then), 'A')
    const s = reload({ ...saved, xp: 40 }, then)
    expect(xpLog(s)).toEqual({ days: [], other: 40 })
  })

  it('still adds up after the debug buttons', () => {
    let s = run(cast(initialState(NOW), 'A'), { type: 'debugLevelUp' })
    expect(xpLog(s)).toMatchObject({ days: [{ xp: 15 }], other: 15 })
    s = cast(run(s, { type: 'debugEarnTier' }, { type: 'debugNextDay', now: NOW }), 'C')
    expect(names(s)[0]).toEqual(['C', ALL])
    expect(names(s).flat()).not.toContain('Walk 10 minutes')
    expect(total(s)).toBe(s.xp)
  })
})
