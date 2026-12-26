import { describe, expect, it } from 'vitest'
import { CANTRIPS, HIGHER, POINT_BOOKS, RETIRED_CANTRIPS, SPELLS } from './catalog'
import { levelInfo } from './config'
import { VARIATIONS } from './interests'
import { isBookOpen, openSpells, skillPoints } from './books'
import { initialState, reducer, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const NOW = new Date(2026, 5, 1, 12).getTime()
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const buy = (bookId: string): Action => ({ type: 'openBook', bookId })

const at = (level: number): GameState => ({ ...initialState(NOW), level, xp: levelInfo(level).xp })

describe('skill points', () => {
  it('come one for each level gained, whatever level the save is already at', () => {
    expect([1, 2, 5, 20].map((l) => skillPoints(at(l)))).toEqual([0, 1, 4, 19])
  })

  it('never go below zero, and a book stays when the level that paid for it is undone', () => {
    const s = { ...run(at(2), buy('endurance')), level: 1 }
    expect([skillPoints(s), isBookOpen(s, 'endurance')]).toEqual([0, true])
  })
})

describe('opening a book', () => {
  it('takes a point', () => {
    expect(isBookOpen(run(at(1), buy('endurance')), 'endurance')).toBe(false)
    const s = run(at(2), buy('endurance'))
    expect([isBookOpen(s, 'endurance'), skillPoints(s)]).toEqual([true, 0])
    expect(isBookOpen(run(s, buy('feasts')), 'feasts')).toBe(false)
  })

  it('can need a level too', () => {
    expect(isBookOpen(run(at(4), buy('making')), 'making')).toBe(false)
    expect(isBookOpen(run(at(5), buy('making')), 'making')).toBe(true)
  })

  it('charges once', () => {
    expect(skillPoints(run(at(5), buy('feasts'), buy('feasts')))).toBe(3)
  })

  it('opens its spells, and nothing else does', () => {
    const add: Action = { type: 'addFromBook', catalogId: 'laps' }
    expect(run(at(2), add).spells).toHaveLength(0)
    expect(openSpells(at(2)).some((e) => e.id === 'laps')).toBe(false)
    expect(run(at(2), buy('endurance'), add).spells.map((x) => x.name)).toEqual(['Swim laps for 20 minutes'])
  })

  it('leaves points alone for a book bought with gold, and keeps what was paid', () => {
    const old = JSON.parse(JSON.stringify({ ...at(3), bought: [{ bookId: 'endurance', price: 15, on: '2026-05-01' }] }))
    const s = hydrate(old, NOW)
    expect([isBookOpen(s, 'endurance'), skillPoints(s), s.bought[0].price]).toEqual([true, 2, 15])
  })
})

it('always leaves a book to choose while there are points, until level 19', () => {
  const canChoose = (level: number) => POINT_BOOKS.filter((b) => b.level <= level).length
  for (let level = 2; level < 19; level++) expect(canChoose(level), `level ${level}`).toBeGreaterThan(level - 1)
  expect(POINT_BOOKS).toHaveLength(18)
})

it('shares an id with another catalog only for the same spell', () => {
  const others = [...SPELLS, ...HIGHER, ...VARIATIONS, ...CANTRIPS, ...RETIRED_CANTRIPS]
  for (const e of POINT_BOOKS.flatMap((b) => b.spells)) {
    const same = others.find((o) => o.id === e.id)
    if (same) expect(e).toEqual(same)
  }
})
