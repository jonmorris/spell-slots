import { describe, expect, it } from 'vitest'
import { READY_CAMPAIGNS } from './campaign-list'
import { mapRows } from './campaign-map'

const days = (rows: ReturnType<typeof mapRows>) => rows.map((r) => r.days.length)

describe('the campaign map', () => {
  it('puts a week in two rows and a longer plan in weeks', () => {
    expect(days(mapRows(7))).toEqual([4, 3])
    expect(days(mapRows(14))).toEqual([7, 7])
    expect(days(mapRows(24))).toEqual([7, 7, 7, 3])
  })

  it('starts a row for each part, and wraps a long one', () => {
    expect(mapRows(16, [{ name: 'The kitchen', from: 1 }, { name: 'The bedroom', from: 7 }])).toEqual([
      { part: 'The kitchen', days: [1, 2, 3, 4, 5, 6] },
      { part: 'The bedroom', days: [7, 8, 9, 10, 11, 12, 13] },
      { part: undefined, days: [14, 15, 16] },
    ])
  })

  it('shows every day of every plan once', () => {
    for (const c of READY_CAMPAIGNS) {
      if (c.kind === 'plan') expect(mapRows(c.days.length, c.parts).flatMap((r) => r.days)).toEqual(c.days.map((_, i) => i + 1))
    }
  })
})
