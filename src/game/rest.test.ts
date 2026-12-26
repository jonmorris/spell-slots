import { describe, expect, it } from 'vitest'
import { BONUS, XP, levelInfo } from './config'
import { addDays } from './date'
import { progressGrid } from './grid'
import { momentOf } from './moments'
import { getDay, initialState, isFinished, lastSpells, moveUpPlace, reducer, wardsToMark, xpLog, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const NOW = new Date(2027, 2, 1, 12).getTime()
const run = (s: GameState, ...actions: Action[]) => actions.reduce(reducer, s)
const start = (): GameState => ({ ...initialState(NOW), level: 10, seenLevel: 10, xp: levelInfo(10).xp })
const earned = (s: GameState) => s.xp - levelInfo(10).xp
const tomorrow = (s: GameState) => addDays(s.today, 1)
const names = (s: GameState, date = s.today) => getDay(s, date).items.map((i) => i.name)
const add = (s: GameState, name: string, date = s.today, extra = {}) => run(s, { type: 'addSpell', spell: { name, ...extra }, prepare: date })
const cast = (s: GameState, i = 0) => run(s, { type: 'toggleItem', itemId: getDay(s, s.today).items[i].id })
const rest = (s: GameState, on = true, date = s.today) => run(s, { type: 'setRest', date, on })
const later = (s: GameState, days = 1) => run(s, { type: 'tick', now: new Date(`${addDays(s.today, days)}T12:00`).getTime() })

describe('a rest day', () => {
  it('sets aside what was not done, keeps what was, and brings it back when undone', () => {
    const s = cast(add(add(add(start(), 'A'), 'B', undefined, { cue: 'After lunch' }), 'C'))
    const resting = rest(s)
    expect(names(resting)).toEqual(['A'])
    expect(rest(resting)).toBe(resting)
    const back = rest(resting, false)
    expect(getDay(back, back.today)).toEqual(getDay(s, s.today))
    expect(earned(back)).toBe(earned(s))
  })

  it('follows a rename, and leaves out what was deleted or no longer fits', () => {
    const s = add(add(add(start(), 'A'), 'B'), 'C')
    const [a, b] = s.spells
    const changed = run(rest(s), { type: 'updateSpell', id: a.id, patch: { name: 'New name' } }, { type: 'deleteSpell', id: b.id })
    expect(names(rest(changed, false))).toEqual(['New name', 'C'])
    let full = rest(s)
    for (const name of ['D', 'E', 'F', 'G']) full = add(full, name)
    expect(names(rest(full, false))).toEqual(['D', 'E', 'F', 'G', 'A'])
  })

  it('brings back all of it after the limit was lowered', () => {
    const s = run(rest(add(add(add(start(), 'A'), 'B'), 'C')), { type: 'setLimit', limit: 1 })
    expect(names(rest(s, false))).toEqual(['A', 'B', 'C'])
  })

  it('leaves out a spell that is one of the day’s cantrips now', () => {
    const s = rest(add(start(), 'A'))
    const day = getDay(s, s.today)
    const cantrips = [{ cantripId: s.spells[0].id, name: 'A', done: true, doneAt: null }]
    expect(names(rest({ ...s, days: { ...s.days, [s.today]: { ...day, cantrips } } }, false))).toEqual([])
  })

  it('can’t be chosen for a day that is over', () => {
    const s = later(start())
    expect(rest(s, true, addDays(s.today, -1))).toBe(s)
  })

  it('stays when the day comes, and on reloading', () => {
    const s = later(rest(start(), true, tomorrow(start())))
    expect(getDay(s, s.today).rest).toEqual({ aside: [] })
    expect(hydrate(JSON.parse(JSON.stringify(s)), new Date(`${s.today}T12:00`).getTime())).toEqual(s)
  })

  it('still lets something be prepared and cast', () => {
    const s = cast(add(rest(start()), 'A'))
    expect(earned(s)).toBe(XP.spell)
    expect(getDay(s, s.today).rest).toBeTruthy()
  })
})

describe('XP for resting', () => {
  it('is what preparing for tomorrow gives, once, and undoing takes it back', () => {
    const s = start()
    const chosen = rest(s, true, tomorrow(s))
    expect(earned(chosen)).toBe(XP.ahead)
    expect(earned(rest(chosen, false, tomorrow(s)))).toBe(0)
    expect(earned(rest(add(s, 'A', tomorrow(s)), true, tomorrow(s)))).toBe(XP.ahead)
    expect(earned(add(chosen, 'A', tomorrow(s)))).toBe(XP.ahead)
  })

  it('is nothing for today', () => {
    expect(earned(rest(start()))).toBe(0)
  })

  it('never makes a finished day, and changes nothing about one', () => {
    const half = rest(cast(add(add(start(), 'A'), 'B')))
    expect([isFinished(getDay(half, half.today)), earned(half)]).toEqual([false, XP.spell])
    const done = cast(add(start(), 'A'))
    expect(earned(rest(done))).toBe(XP.spell + BONUS.day)
  })

  it('leaves the count to every third finished day where it was', () => {
    let s = start()
    for (const name of ['A', 'B']) s = later(cast(add(s, name)))
    s = later(rest(s))
    s = cast(add(s, 'C'))
    expect(earned(s)).toBe(3 * (XP.spell + BONUS.day) + BONUS.third)
    expect(xpLog(s).days).toHaveLength(3)
  })
})

describe('around a rest day', () => {
  it('is marked on the progress grid once it comes', () => {
    const s = rest(start(), true, tomorrow(start()))
    expect(progressGrid(s, 12).groups).toEqual([])
    const [group] = progressGrid(later(s), 12).groups
    expect([group.id, [...group.rows[0].dates]]).toEqual(['rest', [tomorrow(s)]])
  })

  it('is no plan to copy', () => {
    const s = cast(add(rest(later(add(start(), 'A'))), 'B'))
    expect(lastSpells(s, tomorrow(s))?.from).toBe(addDays(s.today, -1))
  })

  it('asks nothing about its wards the next morning', () => {
    const s = later(rest(add(start(), 'No sugar', undefined, { ward: true })))
    expect(wardsToMark(s)).toEqual([])
  })

  it('has no stronger spell put on it', () => {
    const s = run(start(), { type: 'debugEarnTier' })
    const { catalogId } = s.earned[0]
    expect(moveUpPlace(s, catalogId)).toBe('free')
    const resting = rest(s, true, tomorrow(s))
    expect(moveUpPlace(resting, catalogId)).toBe('rest')
    expect(names(run(resting, { type: 'moveUp', catalogId }), tomorrow(s))).toEqual([])
    // The easier one was planned, so undoing the rest brings the harder one in its place.
    const planned = run(s, { type: 'prepare', date: tomorrow(s), spellId: s.spells[0].id })
    const moved = run(rest(planned, true, tomorrow(s)), { type: 'moveUp', catalogId })
    const back = getDay(rest(moved, false, tomorrow(s)), tomorrow(s)).items
    expect(back.map((i) => moved.spells.find((x) => x.id === i.spellId)?.catalogId)).toEqual([catalogId])
  })

  it('buzzes for something cast, not for a finished day', () => {
    const s = add(rest(start()), 'A')
    const action: Action = { type: 'toggleItem', itemId: getDay(s, s.today).items[0].id }
    expect(momentOf(s, action, run(s, action))).toBe('cast')
  })

  it('skips a repeating spell without stopping it', () => {
    const repeat = (s: GameState, weekdays: number[]) => run(s, { type: 'setRepeat', spellId: s.spells[0].id, weekdays })
    const every = [0, 1, 2, 3, 4, 5, 6]
    const s = repeat(run(start(), { type: 'addSpell', spell: { name: 'A' } }), every)
    const resting = rest(s, true, tomorrow(s))
    expect(earned(resting)).toBe(XP.ahead)
    expect(names(resting, tomorrow(s))).toEqual([])
    const undone = rest(resting, false, tomorrow(s))
    expect([names(undone, tomorrow(s)), earned(undone)]).toEqual([['A'], 0])
    const day = later(resting)
    expect([names(day), names(day, tomorrow(day))]).toEqual([[], ['A']])
    // Changed while resting, it follows once the rest is undone.
    expect(names(rest(repeat(resting, []), false, tomorrow(s)), tomorrow(s))).toEqual([])
    const on = repeat(rest(repeat(s, []), true, tomorrow(s)), every)
    expect(names(on, tomorrow(s))).toEqual([])
    expect(names(rest(on, false, tomorrow(s)), tomorrow(s))).toEqual(['A'])
  })
})
