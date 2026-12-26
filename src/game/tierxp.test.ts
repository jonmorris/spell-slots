import { describe, expect, it } from 'vitest'
import { levelInfo } from './config'
import { addDays } from './date'
import { getDay, initialState, reducer, xpLog, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const NOW = new Date(2026, 2, 1, 12).getTime()
const run = (s: GameState, ...actions: Action[]) => actions.reduce(reducer, s)
const start = (level = 10): GameState => ({ ...initialState(NOW), level, seenLevel: level, xp: levelInfo(level).xp })
const reload = (s: GameState) => hydrate(JSON.parse(JSON.stringify(s)), NOW)
const items = (s: GameState, date = s.today) => getDay(s, date).items
const add = (s: GameState, name: string, extra = {}) => run(s, { type: 'addSpell', spell: { name, ...extra }, prepare: s.today })
const cast = (s: GameState, i = 0) => run(s, { type: 'toggleItem', itemId: items(s)[i].id })
/** What casting the first spell gives, and what undoing it leaves, with another still to do so the day isn't finished. */
const gives = (first: GameState) => {
  const s = add(first, 'Something else')
  return [cast(s).xp - s.xp, cast(cast(s)).xp - s.xp]
}

describe('XP by tier', () => {
  it('gives more for a higher tier on the skill tree, and undo takes back the same', () => {
    expect(gives(add(start(), 'Walk 10 minutes', { catalogId: 'walk' }))).toEqual([10, 0])
    expect(gives(add(start(), 'Walk 20 minutes', { catalogId: 'walk-20' }))).toEqual([12, 0])
    expect(gives(add(start(), 'Walk 40 minutes', { catalogId: 'walk-40' }))).toEqual([15, 0])
    expect(gives(add(start(), 'Take a fitness class', { catalogId: 'class' }))).toEqual([12, 0])
  })

  it('gives 10 for a spell or ward the player wrote', () => {
    expect(gives(add(start(), 'Fix the bike'))).toEqual([10, 0])
    expect(gives(add(start(), 'No arguing online', { ward: true }))).toEqual([10, 0])
  })

  it('follows custom tiers up to the third, as far as they have been practiced', () => {
    const s = add({ ...start(), abilities: { ladders: 'on' } }, 'Practice scales', { tiers: ['1', '2', '3', '4'] })
    const after = (days: number): GameState => ({
      ...s,
      days: { ...s.days, ...Object.fromEntries(Array.from({ length: days }, (_, i) => {
        const date = addDays(s.today, -1 - i)
        return [date, { ...getDay(s, date), items: [{ ...items(s)[0], id: `past-${i}`, done: true }] }]
      })) },
    })
    const at = (days: number) => [1, 2, 3, 4].map((tier) => gives(run(after(days), { type: 'resize', date: s.today, itemId: items(s)[0].id, tier })))
    expect(at(4)).toEqual([[10, 0], [10, 0], [10, 0], [10, 0]])
    expect(at(5)).toEqual([[10, 0], [12, 0], [12, 0], [12, 0]])
    expect(at(15)).toEqual([[10, 0], [12, 0], [15, 0], [15, 0]])
  })

  it('pays a harder ward by its tier, even when it is marked the day after', () => {
    let s = add(start(), 'No social media or videos', { ward: true, catalogId: 'no-social-video' })
    expect(gives(s)).toEqual([12, 0])
    s = run(add(s, 'Something else'), { type: 'tick', now: NOW + 24 * 60 * 60 * 1000 })
    const late: Action = { type: 'holdLate', itemId: items(s, addDays(s.today, -1))[0].id }
    expect([run(s, late).xp - s.xp, run(s, late, late).xp - s.xp]).toEqual([12, 0])
    expect(xpLog(run(s, late)).days[0]).toMatchObject({ xp: 12 })
  })

  it('leaves what was already cast at what it gave', () => {
    const before = cast(add(add(start(), 'Walk 20 minutes', { catalogId: 'walk-20' }), 'Something else'))
    const [{ xp: _, ...old }, other] = items(before)
    // Cast before tiers gave more, so it gave 10.
    const s = reload({ ...before, xp: before.xp - 2, days: { [before.today]: { ...getDay(before, before.today), items: [old, other] } } })
    expect(s.xp).toBe(before.xp - 2)
    expect(xpLog(s).days[0].entries).toMatchObject([{ xp: 10 }])
    expect(cast(s).xp).toBe(before.xp - 12)
  })

  it('takes back what a cast gave even if the spell is gone', () => {
    const s = cast(add(add(start(), 'Walk 40 minutes', { catalogId: 'walk-40' }), 'Something else'))
    expect(cast(run(s, { type: 'deleteSpell', id: s.spells[0].id })).xp).toBe(s.xp - 15)
  })
})

describe('a level from when the later totals were lower', () => {
  it('is kept, and undoing today does not cost it', () => {
    const s = reload({ ...cast(add(start(20), 'A')), xp: 13510 })
    expect(s.level).toBe(20)
    expect([cast(s).level, cast(s).xp]).toEqual([20, levelInfo(20).xp])
    expect(reload(s)).toEqual(s)
  })

  it('is kept when undoing a ward from yesterday that was marked today', () => {
    let s = run(add(start(15), 'No sugar', { ward: true }), { type: 'tick', now: NOW + 24 * 60 * 60 * 1000 })
    const late: Action = { type: 'holdLate', itemId: items(s, addDays(s.today, -1))[0].id }
    s = hydrate(JSON.parse(JSON.stringify({ ...run(s, late), xp: 7660 })), NOW + 24 * 60 * 60 * 1000)
    expect([run(s, late).level, run(s, late).xp]).toEqual([15, levelInfo(15).xp])
  })
})
