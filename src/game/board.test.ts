import { describe, expect, it } from 'vitest'
import { BOARD_SIZE, BY_MONTH, BY_SEASON, questBoard, seasonOf } from './board'
import { readyCampaign } from './campaigns'
import { initialState, reducer } from './state'
import { hydrate } from './storage'

const on = (month: number) => initialState(new Date(2026, month - 1, 10, 12).getTime())
const ids = (s = on(1)) => questBoard(s).map((c) => c.id)

describe('the quest board', () => {
  it('knows the season, and turns it around south of the equator', () => {
    expect(['2026-12-01', '2026-02-28', '2026-03-01', '2026-06-15', '2026-11-30'].map((d) => seasonOf(d, false)))
      .toEqual(['winter', 'winter', 'spring', 'summer', 'fall'])
    expect(['2026-12-01', '2026-03-01', '2026-06-15', '2026-11-30'].map((d) => seasonOf(d, true)))
      .toEqual(['summer', 'fall', 'winter', 'spring'])
  })

  it('is full every month, in both halves of the world, with campaigns that exist', () => {
    expect([...Object.values(BY_MONTH), ...Object.values(BY_SEASON)].flat().filter((id) => !readyCampaign(id))).toEqual([])
    for (let month = 1; month <= 12; month++) {
      for (const value of [false, true]) expect(questBoard(reducer(on(month), { type: 'setSouthern', value }))).toHaveLength(BOARD_SIZE)
    }
  })

  it('suits the time of year', () => {
    expect(ids(on(4))).toContain('spring-cleaning')
    expect(ids(on(7))).toContain('summer-slowdown')
    expect(ids(on(1))).toContain('dry-month')
    expect(ids(reducer(on(1), { type: 'setSouthern', value: true }))).toContain('summer-slowdown')
  })

  it('makes room once one is under way', () => {
    const s = reducer(on(4), { type: 'startRun', campaignId: 'spring-cleaning' })
    expect(ids(s)).not.toContain('spring-cleaning')
    expect(ids(s)).toHaveLength(BOARD_SIZE)
  })

  it('opens a save from before it', () => {
    const { southern: _, ...settings } = on(1).settings
    expect(hydrate(JSON.parse(JSON.stringify({ ...on(1), settings })))?.settings.southern).toBe(false)
  })
})
