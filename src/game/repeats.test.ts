import { describe, expect, it } from 'vitest'
import { BONUS, XP, levelInfo } from './config'
import { addDays, weekday } from './date'
import { noRoomTomorrow } from './repeats'
import { getDay, initialState, isFinished, lastSpells, reducer, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const NOW = new Date(2027, 2, 1, 12).getTime()
const DAILY = [0, 1, 2, 3, 4, 5, 6]
const run = (s: GameState, ...actions: Action[]) => actions.reduce(reducer, s)
const start = (level = 3): GameState => ({ ...initialState(NOW), level, seenLevel: level, xp: levelInfo(level).xp })
const add = (s: GameState, id: string, extra = {}) => run(s, { type: 'addSpell', id, spell: { name: id, ...extra } })
const repeat = (s: GameState, spellId: string, weekdays = DAILY) => run(s, { type: 'setRepeat', spellId, weekdays })
const later = (s: GameState, days = 1) => run(s, { type: 'tick', now: new Date(`${addDays(s.today, days)}T12:00`).getTime() })
const tomorrow = (s: GameState) => addDays(s.today, 1)
const names = (s: GameState, date = s.today) => getDay(s, date).items.map((i) => i.name)
const itemId = (s: GameState, name: string, date = s.today) => getDay(s, date).items.find((i) => i.name === name)!.id
const takeOff = (s: GameState, name: string, date = s.today) => run(s, { type: 'unprepare', date, itemId: itemId(s, name, date) })
const cast = (s: GameState, name: string) => run(s, { type: 'toggleItem', itemId: itemId(s, name) })

describe('a spell that repeats', () => {
  it('is there from tomorrow, and leaves today alone', () => {
    const s = repeat(add(start(), 'Walk'), 'Walk')
    expect([names(s), names(s, tomorrow(s))]).toEqual([[], ['Walk']])
    const next = later(s)
    expect([names(next), names(next, tomorrow(next))]).toEqual([['Walk'], ['Walk']])
    expect(hydrate(JSON.parse(JSON.stringify(next)), NOW + 864e5)).toEqual(next)
  })

  it('keeps to its weekdays', () => {
    const base = add(start(), 'Walk')
    let s = repeat(base, 'Walk', [weekday(addDays(base.today, 2))])
    const seen = Array.from({ length: 8 }, () => names((s = later(s))).length)
    expect(seen).toEqual([0, 1, 0, 0, 0, 0, 0, 0])
    expect(names(later(s))).toEqual(['Walk'])
  })

  it('stays off a day it is taken off, and carries on after', () => {
    let s = later(repeat(add(start(), 'Walk'), 'Walk'))
    s = takeOff(takeOff(s, 'Walk'), 'Walk', tomorrow(s))
    s = run(s, { type: 'tick', now: NOW + 864e5 + 1000 })
    expect([names(s), names(s, tomorrow(s))]).toEqual([[], []])
    s = later(s)
    expect([names(s), names(s, tomorrow(s))]).toEqual([[], ['Walk']])
  })

  it('never takes the place of something picked, and waits for a day with room', () => {
    let s = ['A', 'B', 'C', 'Walk'].reduce((x, id) => add(x, id), start())
    s = run(s, { type: 'prepareAll', date: tomorrow(s), spellIds: ['A', 'B', 'C'] })
    s = repeat(s, 'Walk')
    expect(names(s, tomorrow(s))).toEqual(['A', 'B', 'C'])
    expect(noRoomTomorrow(s, s.spells.find((x) => x.id === 'Walk')!)).toBe(true)
    s = later(s)
    expect([names(s), names(s, tomorrow(s))]).toEqual([['A', 'B', 'C'], ['Walk']])
  })

  it('respects a smaller limit the player chose', () => {
    const s = run(add(add(start(), 'A'), 'B'), { type: 'setLimit', limit: 1 })
    expect(names(later(repeat(repeat(s, 'A'), 'B')))).toEqual(['A'])
  })

  it('leaves tomorrow when it stops, unless the player put it there', () => {
    const s = later(repeat(add(start(), 'Walk'), 'Walk'))
    const stopped = repeat(s, 'Walk', [])
    expect([names(stopped), names(stopped, tomorrow(s))]).toEqual([['Walk'], []])
    const own = run(add(start(), 'Walk'), { type: 'prepare', date: tomorrow(start()), spellId: 'Walk' })
    expect(names(repeat(repeat(own, 'Walk'), 'Walk', []), tomorrow(own))).toEqual(['Walk'])
  })

  it('puts nothing on days that were missed, and does not hide what the last real day had', () => {
    let s = repeat(add(add(start(), 'Walk'), 'Read'), 'Walk')
    s = cast(run(s, { type: 'prepare', date: s.today, spellId: 'Read' }), 'Read')
    const from = s.today
    s = later(s, 5)
    expect(names(s)).toEqual(['Walk'])
    expect([2, 3, 4].map((n) => names(s, addDays(from, n)).length)).toEqual([0, 0, 0])
    expect(lastSpells(s, s.today)?.from).toBe(from)
  })

  it('keeps when it is done, and works for a ward', () => {
    let s = repeat(repeat(add(add(start(), 'Walk'), 'No sugar', { ward: true }), 'Walk'), 'No sugar')
    s = run(s, { type: 'setCue', date: tomorrow(s), itemId: itemId(s, 'Walk', tomorrow(s)), cue: 'After dinner' })
    s = later(s, 2)
    expect(getDay(s, tomorrow(s)).items).toMatchObject([{ name: 'Walk', cue: 'After dinner' }, { name: 'No sugar', ward: true }])
  })

  it('does not come back once archived or deleted', () => {
    const s = repeat(add(start(), 'Walk'), 'Walk')
    expect(names(later(run(s, { type: 'updateSpell', id: 'Walk', patch: { archived: true } })))).toEqual([])
    expect(names(later(run(s, { type: 'deleteSpell', id: 'Walk' })))).toEqual([])
  })

  it('passes to the harder spell when moving up', () => {
    let s = run(start(), { type: 'debugEarnTier' })
    const { catalogId } = s.earned[0]
    const easy = s.spells[0]
    s = run(repeat(s, easy.id), { type: 'moveUp', catalogId })
    const hard = s.spells.find((x) => x.catalogId === catalogId)!
    expect([s.spells.find((x) => x.id === easy.id)!.repeat, hard.repeat]).toEqual([[], DAILY])
    expect(names(later(s, 2))).toEqual([hard.name])
  })
})

describe('repeats and XP', () => {
  it('gives nothing for preparing tomorrow, which the player did not do', () => {
    const before = add(add(start(), 'Walk'), 'Read')
    const s = later(repeat(before, 'Walk'))
    expect(s.xp).toBe(before.xp)
    const planned = run(s, { type: 'prepare', date: tomorrow(s), spellId: 'Read' })
    expect(planned.xp).toBe(s.xp + XP.ahead)
    expect(takeOff(planned, 'Read', tomorrow(s)).xp).toBe(s.xp)
  })

  it('counts towards finishing the day until it is taken off', () => {
    let s = later(repeat(add(add(start(), 'Walk'), 'Read'), 'Walk'))
    s = cast(run(s, { type: 'prepare', date: s.today, spellId: 'Read' }), 'Read')
    expect(isFinished(getDay(s, s.today))).toBe(false)
    expect(takeOff(s, 'Walk').xp).toBe(s.xp + BONUS.day)
  })

  it('cannot unfinish a day', () => {
    let s = add(add(start(), 'Walk'), 'Read')
    s = cast(run(s, { type: 'prepare', date: s.today, spellId: 'Read' }), 'Read')
    const set = repeat(s, 'Walk')
    expect([set.xp, isFinished(getDay(set, set.today))]).toEqual([s.xp, true])
  })
})
