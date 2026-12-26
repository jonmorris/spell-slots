import { describe, expect, it } from 'vitest'
import { daysDone, starRings, winFile, winLines, winText, wrapText } from './share'
import { initialState } from './state'
import type { Day, GameState, Spell } from './types'

const item = (spellId: string, done = true) => ({ id: spellId, spellId, name: spellId, cue: '', target: null, tier: null, done, doneAt: null })
const day = (date: string, items: Day['items']): Day => ({ date, items, cantrips: [], extras: [] })

describe('a win to share', () => {
  it('counts each day something was done once, whatever is between them', () => {
    const state: GameState = {
      ...initialState(),
      days: {
        '2026-01-01': day('2026-01-01', [item('a'), item('b')]),
        '2026-01-09': day('2026-01-09', [item('a')]),
        '2026-03-01': day('2026-03-01', [item('a', false)]),
      },
    }
    expect(daysDone(state, 'a')).toBe(2)
  })

  it('counts days at a higher tier, as the skill tree does', () => {
    const spell = (id: string, catalogId: string) => ({ id, name: id, catalogId }) as Spell
    const state: GameState = {
      ...initialState(),
      spells: [spell('a', 'walk'), spell('b', 'walk-20')],
      days: { '2026-01-01': day('2026-01-01', [item('a')]), '2026-01-02': day('2026-01-02', [item('b')]) },
    }
    expect(daysDone(state, 'a')).toBe(2)
    expect(daysDone(state, 'b')).toBe(1)
  })

  it('leaves the name out everywhere once it is cleared', () => {
    const win = { kind: 'days', days: 12, name: '  ' } as const
    expect(winLines(win).title).toBe('And counting')
    expect(winText(win)).toBe('12 days and counting')
  })

  it('never puts the name in the file name', () => {
    expect(winFile({ kind: 'days', days: 12, name: 'Call the clinic' })).toBe('spell-slots-12-days.png')
    expect(winFile({ kind: 'level', level: 5 })).toBe('spell-slots-level-5.png')
  })
})

describe('the stars', () => {
  it('has one for each day, for more than three years', () => {
    for (const days of [3, 4, 11, 12, 30, 31, 100, 365, 1000, 1200]) {
      const { rings } = starRings(days, 230, 430)
      expect(rings.reduce((sum, r) => sum + r.stars, 0), `${days} days`).toBe(days)
      expect(rings.every((r) => r.stars > 0 && r.radius <= 430), `${days} days`).toBe(true)
    }
  })

  it('keeps stars in a ring from touching', () => {
    for (let days = 3; days <= 1200; days++) {
      const { size, rings } = starRings(days, 230, 430)
      for (const r of rings) expect((2 * Math.PI * r.radius) / r.stars, `${days} days`).toBeGreaterThan(size * 2)
    }
  })

  it('stops adding stars when there is no more room', () => {
    const { rings } = starRings(50000, 230, 430)
    expect(rings.length).toBeGreaterThan(0)
  })
})

describe('wrapping a name', () => {
  const measure = (text: string) => Array.from(text).length

  it('breaks between words', () => {
    expect(wrapText('Go to bed on time', 9, measure)).toEqual(['Go to bed', 'on time'])
  })

  it('splits a word longer than a line', () => {
    expect(wrapText('a abcdefgh', 3, measure)).toEqual(['a', 'abc', 'def', 'gh'])
  })
})
