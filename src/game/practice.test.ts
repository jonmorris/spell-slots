import { describe, expect, it } from 'vitest'
import { abilityOn, eligibleAbilities, offeredAbility } from './abilities'
import { levelInfo } from './config'
import { addDays } from './date'
import { activityRecords, longestWeekRun, parseAmount } from './practice'
import { emptyDay, initialState, makeSpell, reducer, type Action } from './state'
import type { GameState, Item, Spell } from './types'

// A Sunday.
const NOW = new Date(2026, 2, 1, 12).getTime()
const TODAY = '2026-03-01'
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const atLevel = (level: number): GameState => ({ ...initialState(NOW), level, xp: levelInfo(level).xp })

const doneItem = (spell: Spell, extra: Partial<Item> = {}): Item => ({
  id: `${spell.id}-item`, spellId: spell.id, name: spell.name, cue: '', target: null, tier: null, done: true, doneAt: null, ...extra,
})

/** A state in which a spell was cast on each of these days before today. */
function castOn(state: GameState, spell: Spell, daysAgo: number[], extra: Partial<Item> = {}): GameState {
  const days = { ...state.days }
  for (const ago of daysAgo) {
    const date = addDays(TODAY, -ago)
    const day = days[date] ?? emptyDay(date)
    days[date] = { ...day, items: [...day.items, doneItem(spell, extra)] }
  }
  return { ...state, days, spells: state.spells.some((s) => s.id === spell.id) ? state.spells : [...state.spells, spell] }
}

describe('abilities', () => {
  it('offers records at level 6 and to anyone already past it', () => {
    expect(offeredAbility(atLevel(5))).toBeNull()
    expect(offeredAbility(atLevel(6))?.id).toBe('records')
    expect(eligibleAbilities(atLevel(20)).map((a) => a.id)).toContain('records')
  })

  it('stays off until enabled, and keeps "Maybe later" out of the way', () => {
    const s = run(atLevel(6), { type: 'setAbility', id: 'records', on: false })
    expect(offeredAbility(s)).toBeNull()
    expect(abilityOn(s, 'records')).toBe(false)
    expect(abilityOn(run(s, { type: 'setAbility', id: 'records', on: true }), 'records')).toBe(true)
  })

  it('cannot be enabled below its level', () => {
    expect(run(atLevel(5), { type: 'setAbility', id: 'records', on: true }).abilities).toEqual({})
  })

  it('loses nothing when turned off', () => {
    const on = run(castOn(atLevel(6), makeSpell({ name: 'Read' }), [1]), { type: 'setAbility', id: 'records', on: true })
    const off = run(on, { type: 'setAbility', id: 'records', on: false })
    expect(activityRecords(off)).toEqual(activityRecords(on))
  })
})

describe('personal records', () => {
  it('continues a run on one completion a week and ends it on a missed week', () => {
    // Saturday then the next day are two weeks. A gap of a whole week ends the run.
    expect(longestWeekRun(['2026-02-28', '2026-03-01'])).toBe(2)
    expect(longestWeekRun(['2026-02-01', '2026-02-14', '2026-02-15'])).toBe(3)
    expect(longestWeekRun(['2026-02-01', '2026-02-07', '2026-02-15'])).toBe(1)
    expect(longestWeekRun([])).toBe(0)
  })

  it('counts weeks across a clock change', () => {
    const sundays = Array.from({ length: 52 }, (_, i) => addDays('2026-01-04', i * 7))
    expect(longestWeekRun(sundays)).toBe(52)
  })

  it('keeps units separate', () => {
    const spell = makeSpell({ name: 'Read' })
    let s = castOn(atLevel(6), spell, [3], { target: '5 pages', tier: 2 })
    s = castOn(s, spell, [2], { target: '1 page', tier: 1 })
    s = castOn(s, spell, [1], { target: '20 minutes', tier: 1 })
    expect(activityRecords(s)[0]).toMatchObject({ times: 3, highest: ['5 pages', '20 minutes'], total: ['6 pages', '20 minutes'] })
  })

  it('ranks targets without a number by tier', () => {
    const spell = makeSpell({ name: 'Climb' })
    let s = castOn(atLevel(6), spell, [3], { target: 'Hard wall', tier: 3 })
    s = castOn(s, spell, [2], { target: 'Easy wall', tier: 1 })
    expect(activityRecords(s)[0]).toMatchObject({ highest: ['Hard wall'], total: [] })
    expect(parseAmount('Hard wall')).toBeNull()
  })

  it('ignores what was prepared and not cast', () => {
    const spell = makeSpell({ name: 'Read' })
    expect(activityRecords(castOn(atLevel(6), spell, [1], { done: false }))).toEqual([])
  })
})
