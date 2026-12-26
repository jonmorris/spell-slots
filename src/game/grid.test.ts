import { describe, expect, it } from 'vitest'
import { addDays } from './date'
import { progressGrid } from './grid'
import { emptyDay, initialState, makeSpell } from './state'
import type { GameState } from './types'

// A Wednesday.
const TODAY = '2026-03-04'
const item = (spellId: string, name: string, done = true) =>
  ({ id: spellId + name, spellId, name, cue: '', target: null, tier: null, done, doneAt: null })
const spells = [makeSpell({ id: 'w', name: 'Walk 10 minutes', catalogId: 'walk' }), makeSpell({ id: 'd', name: 'Call the dentist' })]

/** A save with these spells done, each this many days ago. */
function having(...did: [string, number][]): GameState {
  const state = { ...initialState(new Date(2026, 2, 4, 12).getTime()), spells }
  const days = { ...state.days }
  for (const [id, ago] of did) {
    const date = addDays(TODAY, -ago)
    const day = days[date] ?? emptyDay(date)
    days[date] = { ...day, items: [...day.items, item(id, 'An old name')] }
  }
  return { ...state, days }
}

describe('the progress grid', () => {
  it('is empty before anything is done', () => {
    expect(progressGrid(having(), 12)).toEqual({ weeks: ['2026-03-01'], groups: [], earlier: false })
  })

  it('groups rows by branch under the name a spell has now, most days first', () => {
    const { groups } = progressGrid(having(['d', 0], ['w', 0], ['w', 2]), 12)
    expect(groups.map((g) => [g.id, g.rows.map((r) => r.name)])).toEqual([['vitality', ['Walk 10 minutes']], ['own', ['Call the dentist']]])
    expect([...groups[0].rows[0].dates]).toEqual(['2026-03-02', TODAY])
  })

  it('leaves out what was prepared or offered but not done', () => {
    const state = having()
    const day = { ...emptyDay(TODAY), items: [item('w', 'Walk 10 minutes', false)], cantrips: [{ cantripId: 'bed', name: 'Make the bed', done: false, doneAt: null }] }
    expect(progressGrid({ ...state, days: { [TODAY]: day } }, 12).groups).toEqual([])
  })

  it('puts cantrips in a group of their own and all side quests in one row', () => {
    const extras = [{ id: '1', name: 'One', spellId: null }, { id: '2', name: 'Two', spellId: null }]
    const day = { ...emptyDay(TODAY), extras, cantrips: [{ cantripId: 'bed', name: 'Make the bed', done: true, doneAt: null }] }
    const { groups } = progressGrid({ ...having(), days: { [TODAY]: day } }, 12)
    expect(groups.map((g) => [g.id, g.rows.map((r) => r.name)])).toEqual([['cantrips', ['Make the bed']], ['quests', ['Side quests']]])
  })

  it('starts at the first week with something in it, and keeps what was done with a deleted spell', () => {
    const state = having(['w', 10], ['gone', 0])
    const grid = progressGrid(state, 12)
    expect(grid.weeks).toEqual(['2026-02-22', '2026-03-01'])
    expect(grid.groups.find((g) => g.id === 'own')?.rows[0].name).toBe('An old name')
  })

  it('shows no more weeks than asked, and says when there are earlier ones', () => {
    const state = having(['d', 40], ['w', 0])
    const two = progressGrid(state, 2)
    expect(two).toMatchObject({ weeks: ['2026-02-22', '2026-03-01'], earlier: true })
    expect(two.groups.map((g) => g.id)).toEqual(['vitality'])
    const all = progressGrid(state, 12)
    expect(all.earlier).toBe(false)
    expect(all.weeks[0]).toBe('2026-01-18')
  })
})
