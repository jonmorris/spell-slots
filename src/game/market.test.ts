import { describe, expect, it } from 'vitest'
import { CANTRIPS, HIGHER, RETIRED_CANTRIPS, SPELLS } from './catalog'
import { levelInfo } from './config'
import { VARIATIONS } from './interests'
import { goldBalance, isBought, MARKET, openSpells } from './market'
import { emptyDay, getDay, initialState, reducer, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const NOW = new Date(2026, 5, 1, 12).getTime()
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const buy = (bookId: string): Action => ({ type: 'buyBook', bookId })

/** A player who has cast this many spells before today, with one more prepared. */
function withCasts(n: number, level = 1): GameState {
  const base = { ...initialState(NOW), level, xp: levelInfo(level).xp }
  const items = Array.from({ length: n }, (_, i) => ({
    id: `i${i}`, spellId: `s${i}`, name: 'Own spell', cue: '', target: null, tier: null, done: true, doneAt: null,
  }))
  const days = { ...base.days, '2026-05-01': { ...emptyDay('2026-05-01'), items } }
  return run({ ...base, days }, { type: 'addSpell', spell: { name: 'Mine' }, prepare: base.today })
}
const toggle = (s: GameState) => run(s, { type: 'toggleItem', itemId: getDay(s, s.today).items[0].id })

describe('gold', () => {
  it('comes from every spell cast, the player’s own included, and undoing takes it back', () => {
    const s = withCasts(3)
    expect(goldBalance(s)).toBe(3)
    expect(goldBalance(toggle(s))).toBe(4)
    expect(goldBalance(toggle(toggle(s)))).toBe(3)
  })

  it('does not come from cantrips', () => {
    const s = run(withCasts(0), { type: 'enroll', cantripId: 'bed' }, { type: 'toggleCantrip', cantripId: 'bed' })
    expect(goldBalance(s)).toBe(0)
  })
})

describe('buying a book', () => {
  it('needs the full price, and not one gold less', () => {
    const s = withCasts(14)
    expect(isBought(run(s, buy('endurance')), 'endurance')).toBe(false)
    const bought = run(toggle(s), buy('endurance'))
    expect([isBought(bought, 'endurance'), goldBalance(bought)]).toEqual([true, 0])
  })

  it('needs the level too', () => {
    expect(isBought(run(withCasts(40, 4), buy('making')), 'making')).toBe(false)
    expect(isBought(run(withCasts(40, 5), buy('making')), 'making')).toBe(true)
  })

  it('charges once', () => {
    expect(goldBalance(run(withCasts(40), buy('feasts'), buy('feasts')))).toBe(25)
  })

  it('opens its spells, and nothing else does', () => {
    const add: Action = { type: 'addFromBook', catalogId: 'run' }
    const s = withCasts(20)
    expect(run(s, add).spells).toHaveLength(1)
    expect(openSpells(s).some((e) => e.id === 'run')).toBe(false)
    expect(run(s, buy('endurance'), add).spells.map((x) => x.name)).toEqual(['Mine', 'Run for 20 minutes'])
  })

  it('keeps the book when the cast that paid for it is undone, and owes the gold', () => {
    const s = toggle(run(toggle(withCasts(14)), buy('endurance')))
    expect([isBought(s, 'endurance'), goldBalance(s)]).toEqual([true, -1])
  })
})

it('gives an older save gold for what was already cast', () => {
  const { bought: _, ...old } = JSON.parse(JSON.stringify(withCasts(7)))
  expect(goldBalance(hydrate(old, NOW))).toBe(7)
})

it('shares an id with another catalog only for the same spell', () => {
  const others = [...SPELLS, ...HIGHER, ...VARIATIONS, ...CANTRIPS, ...RETIRED_CANTRIPS]
  for (const e of MARKET.flatMap((b) => b.spells)) {
    const same = others.find((o) => o.id === e.id)
    if (same) expect(e).toEqual(same)
  }
})
