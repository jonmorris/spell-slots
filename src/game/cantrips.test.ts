import { describe, expect, it } from 'vitest'
import { FINISH_DAYS, PAID_TASKS, BONUS, LEVELS, PAID_CASTS, TIER_DAYS, XP, levelForXp, levelInfo, tierXp } from './config'
import { skillPoints } from './books'
import { progressGrid } from './grid'
import { activityRecords } from './practice'
import { castLimit, getDay, initialState, levelReady, reducer, timesCast, totals, xpLog, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const NOW = new Date(2026, 2, 1, 12).getTime()
const run = (s: GameState, ...actions: Action[]) => actions.reduce(reducer, s)
const start = () => run(initialState(NOW), { type: 'enroll', cantripId: 'water' }, { type: 'enroll', cantripId: 'bed' })
const tap = (cantripId: string): Action => ({ type: 'toggleCantrip', cantripId })
const back = (cantripId: string): Action => ({ type: 'uncastCantrip', cantripId })
const times = (s: GameState, id = 'water') => timesCast(getDay(s, s.today).cantrips.find((c) => c.cantripId === id)!)
const reload = (s: GameState) => hydrate(JSON.parse(JSON.stringify(s)), NOW)

describe('cantrips cast more than once a day', () => {
  it('counts up to its own limit and pays for the first three', () => {
    let s = start()
    const seen = Array.from({ length: 9 }, () => {
      s = run(s, tap('water'))
      return [times(s), s.xp]
    })
    expect(seen).toEqual([[1, 2], [2, 4], [3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [8, 6], [8, 6]])
    expect([totals(s).cantrips, times(reload(s))]).toEqual([8, 8])
  })

  it('undoes one at a time and takes back only what that one gave', () => {
    let s = run(start(), tap('water'), tap('water'), tap('water'))
    const seen = [1, 2, 3, 4].map(() => {
      s = run(s, back('water'))
      return [times(s), s.xp]
    })
    expect(seen).toEqual([[2, 4], [1, 2], [0, 0], [0, 0]])
    expect(getDay(s, s.today).cantrips[0]).toMatchObject({ done: false, doneAt: null })
  })

  it('still undoes a once-a-day one with a second tap', () => {
    const s = run(start(), tap('bed'))
    expect([times(s, 'bed'), s.xp]).toEqual([1, 2])
    expect([times(run(s, tap('bed')), 'bed'), run(s, tap('bed')).xp]).toEqual([0, 0])
  })

  it('lets the player set the limit for each, and keeps what was already cast', () => {
    const limit = (cantripId: string, n: number): Action => ({ type: 'setCastLimit', cantripId, limit: n })
    let s = run(start(), limit('bed', 2), tap('bed'), tap('bed'), tap('bed'), tap('water'), tap('water'), tap('water'), limit('water', 2))
    expect([times(s, 'bed'), times(s), s.xp]).toEqual([2, 3, 10])
    // Over the limit, a tap adds nothing and undo still works.
    expect([times(run(s, tap('water'))), times(run(s, back('water')))]).toEqual([3, 2])
    s = run(s, limit('water', 1))
    expect(times(run(s, tap('water')))).toBe(2)
    expect([castLimit(reload(s), 'bed'), castLimit(reload(s), 'water')]).toEqual([2, 1])
    expect([castLimit(run(s, limit('bed', 0)), 'bed'), castLimit(run(s, limit('bed', 99)), 'bed')]).toEqual([1, 10])
  })

  it('keeps what was chosen with the switch, from before each had a limit', () => {
    const { castLimits: _, ...old } = start()
    const s = reload({ ...old, repeats: { bed: true, floss: true, water: true, dishes: false } } as unknown as GameState)
    expect(['bed', 'floss', 'water', 'dishes', 'stretch'].map((id) => castLimit(s, id))).toEqual([3, 3, 8, 1, 3])
    expect('repeats' in s).toBe(false)
    expect(reload(s)).toEqual(s)
  })

  it('counts as one day of practice, in the records and on the grid', () => {
    const s = run(start(), tap('water'), tap('water'), tap('water'))
    expect(activityRecords(s)).toMatchObject([{ id: 'water', times: 1 }])
    expect(progressGrid(s, 4).groups[0].rows[0].dates.size).toBe(1)
  })

  it('is one line in the XP log, with how many times', () => {
    const s = run(start(), tap('water'), tap('water'), tap('water'))
    expect(xpLog(s).days[0].entries).toEqual([{ id: 'water', name: 'Drink a glass of water · 3 times', xp: 6 }])
    expect(xpLog(s).other).toBe(0)
  })

  it('reads a save from before, where one done was cast once', () => {
    const { castLimits: _, ...old } = run(start(), tap('water'))
    const s = hydrate(JSON.parse(JSON.stringify(old)), NOW)
    expect([times(s), s.xp, castLimit(s, 'water'), castLimit(s, 'bed')]).toEqual([1, 2, 8, 1])
  })
})

describe('how fast levels come', () => {
  /**
   * Days to level 20 doing this share of everything there is to do. `moving` is the share of
   * spells that go up a tier as soon as they can: after 5 days, then 10 more. The same share
   * of days are finished, so two thirds is some of what there is to do, on two days out of three.
   */
  const days = (share: number, moving: number) => {
    let xp = 0
    let day = 0
    for (; levelForXp(xp) < 20; day++) {
      const { slots, cantrips } = levelInfo(levelForXp(xp))
      const done = day * share
      const tier = done < TIER_DAYS[2] ? 1 : done < TIER_DAYS[2] + TIER_DAYS[3] ? 2 : 3
      const spell = (1 - moving) * XP.spell + moving * tierXp(tier)
      xp += share * (slots * spell + cantrips * PAID_CASTS * XP.cantrip + PAID_TASKS * XP.extra + XP.finish / FINISH_DAYS + XP.ahead + BONUS.day + BONUS.third / 3)
    }
    return day
  }

  it('takes about 5 and a half months doing everything, and about 8 at two thirds', () => {
    expect([days(1, 0.5), days(2 / 3, 0.5)]).toEqual([165, 247])
  })

  it('is neither rushed by moving everything up nor stalled by staying at tier 1', () => {
    expect([days(1, 1), days(1, 0)]).toEqual([148, 185])
  })
})

describe('a save from when levels took longer', () => {
  /** The totals before, from level 1. */
  const BEFORE = [0, 30, 80, 200, 420, 700, 1100, 1650, 2550, 3500, 4650, 5800, 7000, 8150, 9300, 10500, 13050, 15250, 17600, 20000]
  const saved = (level: number, xp = BEFORE[level - 1]): GameState => {
    const s = initialState(NOW)
    const levelLog = LEVELS.slice(0, level).map((l) => ({ level: l.level, date: s.today }))
    return { ...s, level, xp, seenLevel: level, levelLog }
  }

  it('never loses a level or any XP', () => {
    for (const { level } of LEVELS) {
      const s = reload(saved(level))
      expect([s.xp, s.level]).toEqual([BEFORE[level - 1], level])
    }
  })

  it('has the levels it reaches now waiting, with their skill points', () => {
    const before = saved(10, 4300)
    const waiting = reload(before)
    expect([waiting.level, waiting.xp, levelReady(waiting)]).toEqual([10, 4300, true])
    const s = run(waiting, { type: 'claimLevel' }, { type: 'claimLevel' }, { type: 'claimLevel' })
    expect([s.level, s.xp, levelReady(s)]).toEqual([12, 4300, false])
    expect(skillPoints(s) - skillPoints(before)).toBe(2)
    expect(s.levelLog.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(run(s, { type: 'setAbility', id: 'interest', on: true }).abilities.interest).toBe('on')
    expect(reload(s)).toEqual(s)
  })
})
