import { describe, expect, it } from 'vitest'
import { BONUS, XP, levelInfo } from './config'
import { addDays } from './date'
import { getDay, initialState, reducer, xpLog, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const NOW = new Date(2027, 2, 1, 12).getTime()
const run = (s: GameState, ...actions: Action[]) => actions.reduce(reducer, s)
const start = (): GameState => ({ ...initialState(NOW), level: 10, seenLevel: 10, xp: levelInfo(10).xp })
const reload = (s: GameState) => hydrate(JSON.parse(JSON.stringify(s)), NOW)
const items = (s: GameState, date = s.today) => getDay(s, date).items
const add = (s: GameState, name: string, extra = {}) => run(s, { type: 'addSpell', spell: { name, ...extra }, prepare: s.today })
const cast = (s: GameState, i = 0) => run(s, { type: 'toggleItem', itemId: items(s)[i].id })
const later = (s: GameState, days = 1) => run(s, { type: 'tick', now: new Date(`${addDays(s.today, days)}T12:00`).getTime() })
const takeOff = (s: GameState, i: number) => run(s, { type: 'unprepare', date: s.today, itemId: items(s)[i].id })
/** Bonus XP so far, going by the log. */
const bonus = (s: GameState) =>
  xpLog(s).days.flatMap((d) => d.entries).reduce((n, e) => (e.id === 'day' || e.id === 'third' ? n + e.xp : n), 0)
const logged = (s: GameState) => xpLog(s).days.reduce((n, d) => n + d.xp, 0)
const earned = (s: GameState) => s.xp - levelInfo(10).xp
/** One spell prepared and cast. */
const finishDay = (s: GameState) => cast(add(s, 'A'), items(s).length)

describe('a finished day', () => {
  it('gives its bonus with the last thing prepared, wards included, and undo takes it back', () => {
    const s = add(add(start(), 'A'), 'No sugar', { ward: true })
    const one = cast(s)
    expect([earned(one), bonus(one)]).toEqual([10, 0])
    const all = cast(one, 1)
    expect([earned(all), bonus(all)]).toEqual([20 + BONUS.day, BONUS.day])
    expect([earned(cast(all, 1)), bonus(cast(all, 1))]).toEqual([10, 0])
    expect(earned(cast(cast(all, 1), 1))).toBe(earned(all))
    expect(reload(all)).toEqual(all)
  })

  it('counts what is left when something is taken off, whenever that is', () => {
    const s = cast(add(add(start(), 'A'), 'B'))
    expect(earned(takeOff(s, 1))).toBe(10 + BONUS.day)
  })

  it('is kept when more is added after, done or not', () => {
    const more = add(finishDay(start()), 'B')
    expect(earned(more)).toBe(10 + BONUS.day)
    expect(earned(cast(more, 1))).toBe(20 + BONUS.day)
    expect(earned(cast(cast(more, 1), 1))).toBe(10 + BONUS.day)
    expect(earned(takeOff(more, 1))).toBe(10 + BONUS.day)
  })

  it('needs something prepared', () => {
    expect(bonus(run(start(), { type: 'enroll', cantripId: 'bed' }, { type: 'toggleCantrip', cantripId: 'bed' }))).toBe(0)
    expect(earned(takeOff(add(start(), 'A'), 0))).toBe(0)
  })

  it('can come the next morning, from a ward', () => {
    const s = later(cast(add(add(start(), 'A'), 'No sugar', { ward: true })))
    const late: Action = { type: 'holdLate', itemId: items(s, addDays(s.today, -1))[1].id }
    expect(earned(run(s, late))).toBe(20 + BONUS.day)
    expect(earned(run(s, late, late))).toBe(10)
  })

  it('is not given for days from before it existed', () => {
    const { finishedWith: _, ...old } = getDay(finishDay(start()), start().today)
    const before = { ...finishDay(start()), xp: levelInfo(10).xp + 10 }
    const s = later(reload({ ...before, days: { ...before.days, [old.date]: old } }))
    expect([earned(s), bonus(s)]).toEqual([10, 0])
  })

  it('is worth less than one more spell', () => {
    expect(BONUS.day).toBeLessThan(XP.spell)
  })
})

describe('every third finished day', () => {
  it('gives more, however far apart they are and whatever happened between', () => {
    let s = later(finishDay(start()), 4)
    s = later(cast(add(add(s, 'B'), 'C')))
    s = later(finishDay(s), 20)
    expect(bonus(s)).toBe(2 * BONUS.day)
    s = finishDay(s)
    expect(bonus(s)).toBe(3 * BONUS.day + BONUS.third)
    expect(earned(s)).toBe(logged(s))
    expect(earned(cast(s))).toBe(earned(s) - 10 - BONUS.day - BONUS.third)
    for (let i = 0; i < 3; i++) s = finishDay(later(s))
    expect(bonus(s)).toBe(6 * BONUS.day + 2 * BONUS.third)
  })

  it('still adds up when a late ward makes yesterday finished after today is', () => {
    let s = later(finishDay(start()))
    s = finishDay(later(add(s, 'No sugar', { ward: true })))
    expect(bonus(s)).toBe(2 * BONUS.day)
    const late: Action = { type: 'holdLate', itemId: items(s, addDays(s.today, -1))[0].id }
    const held = run(s, late)
    expect(bonus(held)).toBe(3 * BONUS.day + BONUS.third)
    expect(earned(held)).toBe(logged(held))
    expect(earned(run(held, late))).toBe(earned(s))
  })
})
