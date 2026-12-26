import { describe, expect, it } from 'vitest'
import { LEVELS, MAX_CASTS, XP, levelForXp, levelInfo } from './config'
import { skillPoints } from './books'
import { progressGrid } from './grid'
import { activityRecords } from './practice'
import { canRepeat, getDay, initialState, levelReady, reducer, timesCast, totals, xpLog, type Action } from './state'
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
  it('counts and pays for every cast, up to three', () => {
    let s = start()
    const seen = [1, 2, 3, 4, 5].map(() => {
      s = run(s, tap('water'))
      return [times(s), s.xp]
    })
    expect(seen).toEqual([[1, 2], [2, 4], [3, 6], [3, 6], [3, 6]])
    expect([totals(s).cantrips, times(reload(s))]).toEqual([3, 3])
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

  it('lets the player choose for each, and keeps what was already cast', () => {
    let s = run(start(), { type: 'setRepeats', cantripId: 'bed', on: true }, tap('bed'), tap('bed'), tap('water'), tap('water'))
    s = run(s, { type: 'setRepeats', cantripId: 'water', on: false })
    expect([times(s, 'bed'), times(s), s.xp]).toEqual([2, 2, 8])
    expect(times(run(s, tap('water')))).toBe(1)
    expect([canRepeat(reload(s), 'bed'), canRepeat(reload(s), 'water')]).toEqual([true, false])
  })

  it('counts as one day of practice, in the records and on the grid', () => {
    const s = run(start(), tap('water'), tap('water'), tap('water'))
    expect(activityRecords(s)).toMatchObject([{ id: 'water', times: 1 }])
    expect(progressGrid(s, 4).groups[0].rows[0].dates.size).toBe(1)
  })

  it('keeps a day that had more from before there was a limit', () => {
    let s = run(start(), tap('water'), tap('water'), tap('water'))
    const day = getDay(s, s.today)
    s = reload({ ...s, days: { ...s.days, [s.today]: { ...day, cantrips: day.cantrips.map((c) => (c.done ? { ...c, times: 5 } : c)) } } })
    const seen = [tap('water'), back('water'), back('water'), back('water')].map((a) => [times((s = run(s, a))), s.xp])
    expect(seen).toEqual([[5, 6], [4, 6], [3, 6], [2, 4]])
  })

  it('is one line in the XP log, with how many times', () => {
    const s = run(start(), tap('water'), tap('water'), tap('water'))
    expect(xpLog(s).days[0].entries).toEqual([{ id: 'water', name: 'Drink a glass of water · 3 times', xp: 6 }])
    expect(xpLog(s).other).toBe(0)
  })

  it('reads a save from before, where one done was cast once', () => {
    const { repeats: _, ...old } = run(start(), tap('water'))
    const s = hydrate(JSON.parse(JSON.stringify(old)), NOW)
    expect([times(s), s.xp, canRepeat(s, 'water'), canRepeat(s, 'bed')]).toEqual([1, 2, true, false])
  })
})

describe('how fast levels come', () => {
  /** Days to level 20 doing this share of everything there is to do. */
  const days = (share: number) => {
    let xp = 0
    let day = 0
    for (; levelForXp(xp) < 20; day++) {
      const { slots, cantrips } = levelInfo(levelForXp(xp))
      xp += share * (slots * XP.spell + cantrips * MAX_CASTS * XP.cantrip + XP.extra + XP.ahead)
    }
    return day
  }

  it('takes about 6 months doing everything, and about 9 at two thirds', () => {
    expect([days(1), days(2 / 3)]).toEqual([180, 269])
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
