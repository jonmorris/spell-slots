import { describe, expect, it } from 'vitest'
import { levelInfo } from './config'
import { HIGHER } from './catalog'
import { addDays, dayKey } from './date'
import { daysTowards, isEarned } from './tiers'
import { progressGrid } from './grid'
import { isEligible } from './mastery'
import { getDay, initialState, reducer, wardsToMark, xpLog, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const NOW = new Date(2026, 2, 1, 21).getTime()
const at = (n: number) => NOW + n * 24 * 60 * 60 * 1000
const run = (s: GameState, ...actions: Action[]) => actions.reduce(reducer, s)
const items = (s: GameState, date = s.today) => getDay(s, date).items
const start = (level = 5): GameState => ({ ...initialState(NOW), level, xp: levelInfo(level).xp })
const ward = (s: GameState, name = 'No alcohol') => run(s, { type: 'addSpell', spell: { name, ward: true }, prepare: s.today })
const hold = (s: GameState): Action => ({ type: 'toggleItem', itemId: items(s)[0].id })
const late = (s: GameState): Action => ({ type: 'holdLate', itemId: items(s, addDays(s.today, -1))[0].id })
const nextDay: Action = { type: 'tick', now: at(1) }

describe('wards', () => {
  it('takes a slot and gives what a spell gives', () => {
    const s = ward(start(1))
    expect(items(ward(s, 'No sugar'))).toHaveLength(1)
    const held = run(s, hold(s))
    expect(held.xp).toBe(s.xp + 15)
    expect(run(held, hold(held)).xp).toBe(s.xp)
  })

  it('can be marked the next day, and taken back, for the same XP', () => {
    const s = run(ward(start()), nextDay)
    expect(wardsToMark(s).map((i) => i.name)).toEqual(['No alcohol'])
    const held = run(s, late(s))
    expect(held.xp).toBe(s.xp + 15)
    // It stays where it is, so a slip of the thumb can be undone.
    expect(wardsToMark(held)).toHaveLength(1)
    expect(run(held, late(held))).toMatchObject({ xp: s.xp, level: s.level })
    expect(xpLog(held).days).toMatchObject([{ date: addDays(s.today, -1), xp: 15 }])
  })

  it('pays once, whether marked that night or the next morning', () => {
    let s = ward(start())
    s = run(s, hold(s), nextDay)
    expect(wardsToMark(s)).toEqual([])
    expect(run(s, late(s)).xp).toBe(s.xp)
  })

  it('keeps XP from a late one when the day after comes', () => {
    let s = run(ward(start()), nextDay)
    s = run(s, late(s))
    const after = run(s, { type: 'tick', now: at(2) })
    expect(after.xp).toBe(s.xp)
    expect(wardsToMark(after)).toEqual([])
  })

  it('stops asking when it is put away, or after one day, and leaves no trace', () => {
    const s = run(ward(start()), nextDay)
    const away = run(s, { type: 'closeWard', itemId: wardsToMark(s)[0].id })
    expect(wardsToMark(away)).toEqual([])
    expect(away.xp).toBe(s.xp)
    expect(wardsToMark(run(s, { type: 'tick', now: at(2) }))).toEqual([])
    expect(progressGrid(away, 4).groups).toEqual([])
    expect(xpLog(away).days).toEqual([])
  })

  it('never marks an ordinary spell the day after', () => {
    let s = run(start(), { type: 'addSpell', spell: { name: 'Walk' }, prepare: start().today })
    s = run(s, nextDay)
    expect(run(s, late(s)).xp).toBe(s.xp)
  })

  it('comes along to the next day as a ward', () => {
    let s = run(ward(start()), nextDay)
    s = run(s, { type: 'carryOver', date: s.today, spellIds: [s.spells[0].id] })
    expect(items(s)[0]).toMatchObject({ ward: true, done: false })
  })

  it('has its own group in the grid, even once deleted', () => {
    let s = ward(start())
    s = run(s, hold(s))
    const groups = (x: GameState) => progressGrid(x, 4).groups.map((g) => [g.name, g.rows.map((r) => r.name)])
    expect(groups(s)).toEqual([['Wards', ['No alcohol']]])
    expect(groups(run(s, { type: 'deleteSpell', id: s.spells[0].id }))).toEqual([['Wards', ['No alcohol']]])
  })

  it('lets a spell become a ward, prepared copy and all', () => {
    let s = run(start(), { type: 'addSpell', spell: { name: 'No sugar' }, prepare: start().today })
    s = run(s, { type: 'updateSpell', id: s.spells[0].id, patch: { ward: true } })
    expect(items(s)[0].ward).toBe(true)
  })

  it('is not offered as a cantrip, however long it is kept', () => {
    const s = ward(start())
    expect(isEligible(s, { ...s.spells[0], eligibleOn: s.today })).toBe(false)
  })

  it('loads a save from before wards without changing it', () => {
    let s = run(start(), { type: 'addSpell', spell: { name: 'Walk' }, prepare: start().today })
    s = run(s, hold(s))
    const old = JSON.parse(JSON.stringify(s))
    for (const spell of old.spells) delete spell.ward
    const loaded = hydrate(old, NOW)
    expect(loaded).toMatchObject({ xp: s.xp, level: s.level })
    expect(loaded.spells[0].ward).toBe(false)
    expect(loaded.days).toEqual(old.days)
  })

  it('is a ward when added from its branch, and holding it on enough days earns the harder one', () => {
    let s = run(start(), { type: 'addFromBook', catalogId: 'no-alcohol' })
    expect(s.spells[0].ward).toBe(true)
    for (let n = 0; n < 5; n++) {
      s = run(s, { type: 'tick', now: at(n * 2) }, { type: 'prepare', date: dayKey(at(n * 2)), spellId: s.spells[0].id })
      if (n < 4) s = run(s, hold(s))
    }
    // The last one is marked the morning after, and can be taken back.
    s = run(s, { type: 'tick', now: at(9) })
    expect(isEarned(s, 'no-alcohol-out')).toBe(false)
    const held = run(s, late(s))
    expect(isEarned(held, 'no-alcohol-out')).toBe(true)
    expect(isEarned(run(held, late(held)), 'no-alcohol-out')).toBe(false)
    const up = run(held, { type: 'moveUp', catalogId: 'no-alcohol-out' })
    expect(items(up, addDays(up.today, 1))[0]).toMatchObject({ name: 'No alcohol on a night out', ward: true })
  })

  it('joins one written before the tree had it, keeping its days', () => {
    let s = ward(start(), 'No alcohol')
    s = run(s, hold(s))
    const old = JSON.parse(JSON.stringify(s))
    old.spells[0].catalogId = null
    old.spells.push({ ...old.spells[0], id: 'archived', archived: true })
    old.spells.reverse()
    const loaded = hydrate(old, NOW)
    expect(loaded.spells.map((x) => [x.id === 'archived', x.catalogId])).toEqual([[true, null], [false, 'no-alcohol']])
    expect(loaded).toMatchObject({ xp: s.xp, level: s.level })
    expect(daysTowards(loaded, HIGHER.find((e) => e.id === 'no-alcohol-out')!)).toBe(1)
  })

  it('only joins wards with the same name', () => {
    const s = run(ward(start(), 'No gossip'), { type: 'addSpell', spell: { name: 'No sugar' } })
    expect(s.spells.map((x) => x.catalogId)).toEqual([null, null])
  })
})
