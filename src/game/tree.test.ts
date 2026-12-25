import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HIGHER, SPELLS } from './catalog'
import { MARKET } from './market'
import { emptyDay, initialState, reducer, type Action } from './state'
import { branchOf, skillTree } from './tree'
import type { GameState } from './types'

const NOW = new Date(2026, 5, 1, 12).getTime()
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const all = (state: GameState) => skillTree(state).flatMap((b) => [...b.chains.flat(), ...b.books.flatMap((g) => g.spells)])
const find = (state: GameState, id: string) => all(state).find((n) => n.entry.id === id)!

/** Walk 10 minutes added, and cast on this many earlier days. */
function walked(days: number): GameState {
  const s = run(initialState(NOW), { type: 'addFromBook', catalogId: 'walk' })
  const spell = s.spells.find((x) => x.catalogId === 'walk')!
  const past = Array.from({ length: days }, (_, i) => `2026-04-${String(i + 1).padStart(2, '0')}`)
  const item = { spellId: spell.id, name: spell.name, cue: '', target: null, tier: null, done: true, doneAt: null }
  return { ...s, days: { ...s.days, ...Object.fromEntries(past.map((d) => [d, { ...emptyDay(d), items: [{ ...item, id: d }] }])) } }
}

describe('the skill tree', () => {
  it('holds every spell once, and every book on one branch', () => {
    const s = initialState(NOW)
    const ids = [...SPELLS, ...HIGHER, ...MARKET.flatMap((b) => b.spells)].map((e) => e.id)
    expect(all(s).map((n) => n.entry.id).sort()).toEqual(ids.sort())
    expect(skillTree(s).flatMap((b) => b.books.map((g) => g.book.id)).sort()).toEqual(MARKET.map((b) => b.id).sort())
  })

  it('puts each tier straight after the one below it', () => {
    for (const chain of skillTree(initialState(NOW)).flatMap((b) => b.chains)) {
      expect(chain.map((n) => n.tier)).toEqual(chain.map((_, i) => i + 1))
    }
  })

  it('says what a locked tier takes, by the player’s own name for the spell below', () => {
    const s = walked(3)
    const renamed = run(s, { type: 'updateSpell', id: s.spells.find((x) => x.catalogId === 'walk')!.id, patch: { name: 'Morning walk' } })
    const next = HIGHER.find((e) => e.needs.spell === 'walk')!
    expect(find(renamed, 'walk').status).toBe('added')
    expect(find(renamed, next.id)).toMatchObject({ status: 'locked', needs: { spell: 'walk', name: 'Morning walk', times: 5, done: 3 } })
  })

  it('opens the spells of a book once it is bought', () => {
    const book = MARKET.find((b) => b.id === 'endurance')!
    const s = initialState(NOW)
    expect(find(s, 'run')).toMatchObject({ status: 'locked', needs: null, tier: 2 })
    const bought = { ...s, bought: [{ bookId: book.id, price: 0, points: book.points, on: s.today }] }
    expect(find(bought, 'run').status).toBe('open')
    expect(find(run(bought, { type: 'addFromBook', catalogId: 'run' }), 'run').status).toBe('added')
  })
})

it('brings a spell back with its days when it is taken out and added again', () => {
  const s = walked(3)
  const id = s.spells[0].id
  const today = run(s, { type: 'prepare', date: s.today, spellId: id })
  const out = run(today, { type: 'updateSpell', id, patch: { archived: true } })
  expect(find(out, 'walk').status).toBe('open')
  expect(out.days[s.today].items).toEqual([])
  const back = run(out, { type: 'addFromBook', catalogId: 'walk', prepare: s.today })
  expect(back.spells.map((x) => [x.id, x.archived])).toEqual([[id, false]])
  expect(back.days[s.today].items.map((i) => i.spellId)).toEqual([id])
  expect(find(back, 'walk-20')).toMatchObject({ needs: { done: 3 } })
})

it('knows the branch of every spell on the tree, and none for a spell of your own', () => {
  for (const branch of skillTree(initialState(NOW))) {
    const spells = [...branch.chains.flat(), ...branch.books.flatMap((b) => b.spells)]
    for (const s of spells) expect(branchOf(s.entry.id)?.id, s.entry.id).toBe(branch.book.id)
  }
  expect(branchOf(null)).toBeNull()
})

it('has a color for every branch', () => {
  const css = readFileSync('src/styles.css', 'utf8')
  for (const b of skillTree(initialState(NOW))) expect(css).toContain(`[data-branch='${b.book.id}'] { --branch: #`)
})
