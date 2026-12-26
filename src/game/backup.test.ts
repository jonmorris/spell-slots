import { describe, expect, it } from 'vitest'
import { isWhole } from './backup'
import { initialState, reducer, type Action } from './state'
import { importFile } from './storage'
import type { GameState } from './types'

const NOW = new Date(2026, 2, 1, 12).getTime()

/** A save with something in most of its lists. */
const played = (): GameState => {
  const s: GameState = { ...initialState(NOW), onboarded: true, level: 8, seenLevel: 8, xp: 1650 }
  const actions: Action[] = [
    { type: 'addSpell', id: 'a', spell: { name: 'Read', tiers: ['5 pages', '10 pages'], checklist: ['Find the book'] }, prepare: s.today },
    { type: 'addSpell', id: 'b', spell: { name: 'No sugar', ward: true }, prepare: s.today },
    { type: 'enroll', cantripId: 'water' },
    { type: 'toggleCantrip', cantripId: 'water' },
  ]
  return actions.reduce(reducer, s)
}

const file = (save: unknown) => new File([JSON.stringify(save)], 'save.json')

describe('bringing in a backup', () => {
  it('takes a whole one', async () => {
    expect(isWhole(initialState(NOW))).toBe(true)
    expect(isWhole(played())).toBe(true)
    expect((await importFile(file(played()))).spells.map((s) => s.name)).toEqual(['Read', 'No sugar'])
  })

  it('takes one from the first version', async () => {
    const old = { spells: [{ id: 'x', name: 'Write', tier: 2 }], today: { date: '2026-02-28', prepared: [{ id: 'p', spellId: 'x', name: 'Write', tier: 2, done: true }] } }
    expect((await importFile(file(old))).spells[0].name).toBe('Write')
  })

  it('takes one from before some fields existed', async () => {
    const { savedCantrips: _, castLimits: __, settings: ___, xpFrom: ____, ...older } = played()
    await expect(importFile(file(older))).resolves.toBeTruthy()
  })

  it('turns away one with the wrong kind of thing in it', async () => {
    const s = played()
    const day = s.days[s.today]
    const broken: unknown[] = [
      null,
      { ...s, xp: 'lots' },
      { ...s, level: null },
      { ...s, days: { [s.today]: { ...day, items: [{ ...day.items[0], xp: '10' }] } } },
      { ...s, today: 'tomorrow' },
      { ...s, spells: [null] },
      { ...s, spells: [{ ...s.spells[0], name: { a: 1 } }] },
      { ...s, spells: [{ ...s.spells[0], tiers: 'one' }] },
      { ...s, spells: [{ ...s.spells[0], repeat: 'daily' }] },
      { ...s, days: null },
      { ...s, days: { [s.today]: { ...day, items: [{ ...day.items[0], checklist: 'all' }] } } },
      { ...s, days: { [s.today]: { ...day, items: 'none' } } },
      { ...s, days: { [s.today]: { ...day, finishedWith: 3 } } },
      { ...s, days: { [s.today]: { ...day, rest: true } } },
      { ...s, days: { [s.today]: { ...day, rest: { aside: [{ id: 1 }] } } } },
      { ...s, days: { [s.today]: { ...day, cantrips: [{ cantripId: 1 }] } } },
      { ...s, sideQuest: { id: 'q', name: ['a'] } },
    ]
    for (const save of broken) await expect(importFile(file(save))).rejects.toThrow()
  })
})
