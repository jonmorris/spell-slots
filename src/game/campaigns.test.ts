import { describe, expect, it } from 'vitest'
import { isWhole } from './backup'
import { dayOfStep, hasSpell, monthEnd, nextDate, nextDay, nextFirst, openRuns, planOf, runDates, runLabel, stepOf, toResume } from './campaigns'
import type { CampaignPlan } from './campaign-kinds'
import { READY_CAMPAIGNS } from './campaign-list'
import { FINISH_DAYS, XP, levelInfo } from './config'
import { addDays } from './date'
import { progressGrid } from './grid'
import { activityRecords } from './practice'
import { getDay, initialState, lastSpells, reducer, xpEntries, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const noon = (day: number) => new Date(2026, 2, 10 + day, 12).getTime()
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const toDay = (s: GameState, day: number) => run(s, { type: 'tick', now: noon(day) })
/** Level 3 has 3 slots. */
const player = (level = 3): GameState => ({ ...initialState(noon(0)), level, seenLevel: level, xp: levelInfo(level).xp })
const HOUSE: Action = { type: 'startRun', campaignId: 'calmer-house' }
const DRY: Action = { type: 'startRun', campaignId: 'dry-month' }
const plan = READY_CAMPAIGNS.find((c) => c.id === 'calmer-house') as CampaignPlan

const items = (s: GameState, ahead = 0) => getDay(s, addDays(s.today, ahead)).items
const names = (s: GameState, ahead = 0) => items(s, ahead).map((i) => i.name)
const castAll = (s: GameState) => run(s, ...items(s).filter((i) => !i.done).map((i): Action => ({ type: 'toggleItem', itemId: i.id })))
const stepNames = (day: number) => plan.days[day - 1].map((x) => x.name)
const next = (s: GameState) => nextDay(s, s.runs[0])?.day ?? null
/** Plays from one day to another, casting everything. */
const play = (s: GameState, from: number, to: number) => {
  for (let day = from; day <= to; day++) s = castAll(toDay(s, day))
  return s
}

describe('a plan for each day', () => {
  it('prepares the first day, and nothing for tomorrow yet', () => {
    const s = run(player(), HOUSE)
    expect(names(s)).toEqual(stepNames(1))
    expect(names(s, 1)).toEqual([])
  })

  it('has the next day ready for tomorrow once today is done, and undoing takes it off', () => {
    const done = castAll(run(player(), HOUSE))
    expect(names(done, 1)).toEqual(stepNames(2))
    const undone = run(done, { type: 'toggleItem', itemId: items(done)[0].id })
    expect(names(undone, 1)).toEqual([])
    expect(names(castAll(undone), 1)).toEqual(stepNames(2))
  })

  it('waits when a day is missed, and never starts over', () => {
    const s = toDay(play(run(player(), HOUSE), 0, 1), 9)
    expect(next(s)).toBe(3)
    expect(names(s)).toEqual(stepNames(3))
  })

  it('carries over only the step that was left', () => {
    const five = toDay(play(run(player(), HOUSE), 0, 3), 4)
    const half = run(five, { type: 'toggleItem', itemId: items(five)[0].id })
    expect(names(half, 1)).toEqual([])
    expect(names(toDay(half, 5))).toEqual([stepNames(5)[1]])
  })

  it('takes only the free slots, and the rest waits', () => {
    const one = toDay(play(run(player(1), HOUSE), 0, 3), 4)
    expect(names(one)).toEqual([stepNames(5)[0]])
    expect(names(castAll(one), 1)).toEqual([stepNames(5)[1]])
    const full = run(player(1), { type: 'addSpell', spell: { name: 'Mine' }, prepare: player().today }, HOUSE)
    expect(names(full)).toEqual(['Mine'])
    expect(names(full, 1)).toEqual(stepNames(1))
  })

  it('leaves off what the player took off, until the next day or until asked', () => {
    const s = run(player(), HOUSE)
    const off = run(s, { type: 'unprepare', date: s.today, itemId: items(s)[0].id }, { type: 'tick', now: noon(0) })
    expect(names(off)).toEqual([])
    const back = run(off, { type: 'prepareRun', runId: off.runs[0].id, date: off.today })
    expect(names(back)).toEqual(stepNames(1))
    expect(names(toDay(off, 1))).toEqual(stepNames(1))
  })

  it('never prepares a step twice when it was moved', () => {
    const s = run(player(), HOUSE)
    const moved = run(s, { type: 'reschedule', itemId: items(s)[0].id, to: addDays(s.today, 3) })
    expect(names(toDay(moved, 1))).toEqual([])
    expect(names(toDay(moved, 3))).toEqual(stepNames(1))
  })

  it('can leave a step out, but not the last one', () => {
    const s = run(player(), HOUSE)
    const skip = (x: GameState, stepId: string) => run(x, { type: 'skipStep', runId: x.runs[0].id, stepId })
    const without = skip(s, 'trash')
    expect(names(without)).toEqual([])
    expect(next(without)).toBe(2)
    const all = plan.days.flat().reduce((x, step) => skip(x, step.id), s)
    expect(planOf(all, all.runs[0]).flatMap((d) => d.steps).filter((x) => !x.skipped).map((x) => x.id)).toEqual(['sit'])
    expect(all.accomplishments).toEqual([])
  })

  it('finishes with the last step, pays once, and undoing takes it back', () => {
    const almost = toDay(play(run(player(6), HOUSE), 0, plan.days.length - 2), plan.days.length - 1)
    const done = castAll(almost)
    expect(done.accomplishments).toMatchObject([{ kind: 'run', name: 'A calmer house', xp: XP.finish }])
    expect(openRuns(done)).toEqual([])
    const undone = run(done, { type: 'toggleItem', itemId: items(done)[0].id })
    expect(undone.accomplishments).toEqual([])
    expect(undone.xp).toBe(almost.xp)
    expect(openRuns(run(toDay(done, 20), HOUSE))).toHaveLength(1)
  })

  it('pays an ordinary spell for each step', () => {
    const s = castAll(run(player(), HOUSE))
    expect(xpEntries(s, s.today)[0]).toMatchObject({ name: stepNames(1)[0], xp: XP.spell })
  })

  it('shares one row on the grid, keeps out of the records, and is no plan to copy', () => {
    const s = play(run(player(), HOUSE), 0, 2)
    expect(progressGrid(s, 4).groups.flatMap((g) => g.rows.map((r) => [r.name, r.dates.size]))).toEqual([['A calmer house', 3]])
    expect(activityRecords(s)).toEqual([])
    expect(lastSpells(toDay(s, 3), addDays(s.today, 1))?? null).toBeNull()
  })
})

describe('how many at once', () => {
  const WEEK: Action = { type: 'startRun', campaignId: 'house-reset' }
  const instead = (a: Action) => ({ ...a, instead: true }) as Action
  const open = (s: GameState) => openRuns(s).map((r) => r.campaignId)

  it('is one plan and one month, and a second waits for a yes', () => {
    const s = run(player(), HOUSE, DRY)
    expect(open(s)).toEqual(['calmer-house', 'dry-month'])
    expect(run(s, WEEK)).toBe(s)
    const switched = run(s, instead(WEEK))
    expect(open(switched)).toEqual(['dry-month', 'house-reset'])
    expect(names(switched).sort()).toEqual(['No alcohol', 'Take out all the trash and recycling'])
  })

  it('switching keeps what was done, and the first can go on from the same day', () => {
    const s = toDay(play(run(player(), HOUSE), 0, 3), 4)
    const away = run(s, instead(WEEK))
    expect(away.xp).toBe(s.xp)
    const back = run(toDay(castAll(away), 5), { ...HOUSE, instead: true, resume: true } as Action)
    expect(open(back)).toEqual(['calmer-house'])
    expect(back.runs).toHaveLength(2)
    expect(names(back)).toEqual(stepNames(5))
    expect(run(player(), { ...HOUSE, resume: true } as Action).runs).toEqual([])
    const finished = play(back, 5, 14)
    expect(finished.accomplishments).toMatchObject([{ name: 'A calmer house', xp: XP.finish }])
  })

  it('lets a month be set for after the one under way', () => {
    const own = run(player(), { type: 'addSpell', id: 'draw', spell: { name: 'Draw' } }, { type: 'startRun', campaignId: 'own-month', spellId: 'draw' })
    expect(run(own, DRY).runs).toHaveLength(1)
    expect(run(own, { ...DRY, startsOn: '2026-05-01' } as Action).runs).toHaveLength(2)
    // One that overlaps shortens the first, which carries on until then.
    const both = run(own, instead({ ...DRY, startsOn: '2026-04-01' } as Action))
    expect(both.runs).toMatchObject([{ endsOn: '2026-03-31', leftOn: null }, { startsOn: '2026-04-01' }])
    expect(names(both, 1)).toEqual(['Draw'])
    expect(names(toDay(both, 22))).toEqual(['No alcohol'])
    const soon = run(own, instead({ ...DRY, startsOn: addDays(own.today, 1) } as Action))
    expect([names(soon), names(soon, 1)]).toEqual([['Draw'], ['No alcohol']])
  })

  it('going on the same day doesn’t bring the next day forward', () => {
    const s = castAll(run(player(), HOUSE))
    const back = run(s, { type: 'endRun', runId: s.runs[0].id }, { ...HOUSE, resume: true } as Action)
    expect(names(back)).toEqual(stepNames(1))
    expect(names(back, 1)).toEqual(stepNames(2))
  })

  it('offers no old one to go on from after a later one was finished', () => {
    const week = READY_CAMPAIGNS.find((c) => c.id === 'house-reset')!
    let s = play(run(player(), WEEK), 0, 2)
    s = run(toDay(s, 3), { type: 'endRun', runId: s.runs[0].id })
    expect(toResume(s, week)?.id).toBe(s.runs[0].id)
    s = play(run(s, WEEK), 3, 9)
    expect(openRuns(s)).toEqual([])
    expect(toResume(toDay(s, 10), week)).toBeUndefined()
  })

  it('no longer offers a retired one, but lets it be finished', () => {
    const week = READY_CAMPAIGNS.find((c) => c.id === 'house-reset')!
    const s = run(player(), WEEK)
    week.retired = true
    try {
      expect(run(player(), WEEK).runs).toEqual([])
      expect(openRuns(play(s, 0, 6))).toEqual([])
    } finally {
      delete week.retired
    }
  })
})

describe('longer plans', () => {
  const FIVE_K: Action = { type: 'startRun', campaignId: 'first-5k' }
  const plans = READY_CAMPAIGNS.filter((c): c is CampaignPlan => c.kind === 'plan')

  it('leaves a day off after each run, however it is prepared', () => {
    const s = castAll(run(player(), FIVE_K))
    expect(names(s, 1)).toEqual([])
    expect(nextDate(s, s.runs[0])).toBe(addDays(s.today, 2))
    const asked = run(s, { type: 'prepareRun', runId: s.runs[0].id, date: addDays(s.today, 1) })
    expect(names(asked, 1)).toEqual([])
    const off = toDay(s, 1)
    expect([names(off), names(off, 1)]).toEqual([[], [plans.find((c) => c.id === 'first-5k')!.days[1][0].name]])
    expect(runLabel(off, items(off, 1)[0])).toBe('First 5K, run 2')
    expect(names(toDay(s, 9))).toHaveLength(1)
  })

  it('keeps the day off when starting over, or switching between running and lifting', () => {
    const done = castAll(run(player(), FIVE_K))
    const ended = run(done, { type: 'endRun', runId: done.runs[0].id })
    const LIFT: Action = { type: 'startRun', campaignId: 'zero-to-lifting' }
    for (const next of [FIVE_K, LIFT]) {
      const s = run(ended, next)
      expect([items(s).filter((i) => !i.done), items(s, 1), items(toDay(s, 1))]).toEqual([[], [], []])
      expect(items(toDay(s, 2))).toHaveLength(1)
    }
    expect(names(run(ended, HOUSE))).toContain(stepNames(1)[0])
  })

  it('undoing a run brings it back as the next one', () => {
    const done = castAll(run(player(), FIVE_K))
    const undone = run(done, { type: 'toggleItem', itemId: items(done)[0].id })
    expect(nextDay(undone, undone.runs[0])?.day).toBe(1)
    expect(names(undone, 1)).toEqual([])
  })

  it('has parts that start on days it has, in order', () => {
    for (const { name, days, parts = [] } of plans) {
      const from = parts.map((p) => p.from)
      expect([name, from]).toEqual([name, [...new Set(from)].sort((a, b) => a - b)])
      if (parts.length > 0) expect([name, from[0], from.every((f) => f <= days.length)]).toEqual([name, 1, true])
    }
  })
})

describe('the week-long plans', () => {
  const weeks = READY_CAMPAIGNS.filter((c): c is CampaignPlan => c.kind === 'plan' && c.days.length === 7)

  it.each(weeks.map((c) => [c.name, c] as const))('%s has one step a day, finishes in 7 days, and pays once', (_, week) => {
    const s = play(run(player(1), { type: 'startRun', campaignId: week.id }), 0, 6)
    expect(week.days.every((d) => d.length === 1)).toBe(true)
    expect(s.accomplishments).toMatchObject([{ kind: 'run', name: week.name, xp: XP.finish }])
    expect(openRuns(s)).toEqual([])
  })

  it('says how to do every step, and gives a smaller version', () => {
    expect(weeks.flatMap((c) => c.days.flat()).filter((x) => !x.how || !x.smaller)).toEqual([])
    const s = run(player(), { type: 'startRun', campaignId: 'house-reset' })
    expect(stepOf(s, items(s)[0])?.smaller).toBe('Empty the fullest one')
    expect(stepOf(s, { ...items(s)[0], step: undefined })).toBeUndefined()
  })
})

describe('a month of one ward or spell', () => {
  it('has its ward in a slot every morning, whatever happened before', () => {
    const s = run(player(), DRY)
    expect(names(s)).toEqual(['No alcohol'])
    expect(names(s, 1)).toEqual(['No alcohol'])
    expect(names(toDay(s, 12))).toEqual(['No alcohol'])
  })

  it('counts the days held and nothing else', () => {
    const s = toDay(castAll(toDay(castAll(run(player(), DRY)), 4)), 8)
    expect(runDates(s, s.runs[0])).toHaveLength(2)
  })

  it('ends by itself, and the last day can still be marked the next morning', () => {
    const last = play(run(player(), DRY), 0, 28)
    const morning = toDay(toDay(last, 29), 30)
    expect(openRuns(morning)).toEqual([])
    expect(names(morning)).toEqual([])
    expect(morning.accomplishments).toMatchObject([{ kind: 'run', xp: XP.finish }])
    const marked = run(morning, { type: 'holdLate', itemId: getDay(morning, addDays(morning.today, -1)).items[0].id })
    expect(runDates(marked, marked.runs[0])).toHaveLength(30)
  })

  it('just ends when nothing was held, and gives no XP for only a few days', () => {
    expect(toDay(run(player(), DRY), 40).accomplishments).toEqual([])
    const few = toDay(play(run(player(), DRY), 0, FINISH_DAYS - 2), 40)
    expect(few.accomplishments).toMatchObject([{ xp: 0 }])
  })

  it('can start on the first and take the whole month', () => {
    const s = run(player(), { ...DRY, startsOn: nextFirst(player().today) } as Action)
    expect(s.runs[0]).toMatchObject({ startsOn: '2026-04-01', endsOn: '2026-04-30' })
    expect(names(s)).toEqual([])
    expect(names(toDay(s, 22))).toEqual(['No alcohol'])
    expect(monthEnd('2026-02-01')).toBe('2026-02-28')
    expect(monthEnd('2026-03-10')).toBe('2026-04-08')
  })

  it('works for a spell of the player’s own, once at a time', () => {
    const own = run(player(), { type: 'addSpell', id: 'draw', spell: { name: 'Draw' } })
    const begin: Action = { type: 'startRun', campaignId: 'own-month', spellId: 'draw' }
    const s = run(own, begin, begin)
    expect(s.runs.map((r) => r.name)).toEqual(['A month of “Draw”'])
    expect(run(own, { type: 'startRun', campaignId: 'own-month' }).runs).toEqual([])
  })
})

describe('what the review found', () => {
  const mine = (id: string, repeat: number[] = []) => run(player(), { type: 'addSpell', id, spell: { name: id, repeat } })
  const month = (spellId: string): Action => ({ type: 'startRun', campaignId: 'own-month', spellId })
  const EVERY = [0, 1, 2, 3, 4, 5, 6]

  it('leaving out tomorrow’s step brings the next one', () => {
    const s = castAll(run(player(), HOUSE))
    const without = run(s, { type: 'skipStep', runId: s.runs[0].id, stepId: 'entry' })
    expect(names(without, 1)).toEqual(stepNames(3))
  })

  it('a day done early still has the next one ready', () => {
    const full = run(player(1), { type: 'addSpell', spell: { name: 'Mine' }, prepare: player().today }, HOUSE)
    const off = run(full, { type: 'unprepare', date: full.today, itemId: items(full)[0].id }, { type: 'unprepare', date: addDays(full.today, 1), itemId: items(full, 1)[0].id })
    const s = castAll(run(off, { type: 'prepareRun', runId: off.runs[0].id, date: off.today }))
    expect(names(s, 1)).toEqual(stepNames(2))
  })

  it('a spell already prepared by the player or a repeat stays off once taken off', () => {
    const tomorrow = addDays(player().today, 1)
    const own = run(mine('Draw'), { type: 'prepare', date: tomorrow, spellId: 'Draw' }, month('Draw'))
    const off = run(own, { type: 'unprepare', date: tomorrow, itemId: items(own, 1)[0].id })
    expect(names(toDay(off, 1))).toEqual([])
  })

  it('a month and a repeat of the same spell leave each other alone', () => {
    const s = run(mine('Draw'), month('Draw'))
    const cleared = run(s, { type: 'setRepeat', spellId: 'Draw', weekdays: EVERY }, { type: 'setRepeat', spellId: 'Draw', weekdays: [] })
    expect(names(cleared, 1)).toEqual(['Draw'])
    const both = run(s, { type: 'setRepeat', spellId: 'Draw', weekdays: EVERY })
    expect(names(run(both, { type: 'endRun', runId: both.runs[0].id }), 1)).toEqual(['Draw'])
  })

  it('moving up its spell moves the month and keeps its days', () => {
    let s = run(player(), { type: 'addFromBook', catalogId: 'walk' })
    s = run(s, month(s.spells[0].id))
    s = play(s, 0, 4)
    s = run(s, { type: 'moveUp', catalogId: 'walk-20' })
    expect(names(s, 1)).toEqual(['Walk 20 minutes'])
    s = castAll(toDay(s, 6))
    expect(names(s)).toEqual(['Walk 20 minutes'])
    expect(runDates(s, s.runs[0])).toHaveLength(6)
  })

  it('can’t start again on the day it was finished, while that can be undone', () => {
    const done = play(run(player(6), HOUSE), 0, plan.days.length - 1)
    expect(run(done, HOUSE).runs).toHaveLength(1)
  })

  it('pays one of two overlapping months at once when the other stops paying', () => {
    let s = run(mine('Draw'), { type: 'addSpell', id: 'Ward', spell: { name: 'Ward', ward: true } }, month('Draw'))
    // Only a save from before the limit has two at once.
    s = { ...s, runs: [...s.runs, { ...s.runs[0], id: 'second', spellId: 'Ward' }] }
    s = run(s, { type: 'tick', now: noon(0) })
    s = toDay(play(s, 0, FINISH_DAYS - 1), 30)
    expect(s.accomplishments.map((a) => a.xp).sort()).toEqual([0, XP.finish])
    expect(run(s, { type: 'setSound', value: true }).accomplishments).toEqual(s.accomplishments)
  })

  it('offers no second one on the same spell, and says when its spell has gone', () => {
    const s = run(player(), DRY)
    const ward = s.spells[0].id
    expect(run(s, month(ward)).runs).toHaveLength(1)
    const gone = run(s, { type: 'deleteSpell', id: ward })
    expect(hasSpell(gone, gone.runs[0])).toBe(false)
    expect(run(gone, DRY).runs).toHaveLength(1)
  })

  it('starts tomorrow when today is a rest day', () => {
    const s = run(player(), { type: 'setRest', date: player().today, on: true }, HOUSE)
    expect(names(s, 1)).toEqual(stepNames(1))
  })
})

describe('both kinds', () => {
  it('ending one early takes off what is left and keeps what was done', () => {
    const s = castAll(run(player(), HOUSE, DRY))
    const ended = run(s, ...s.runs.map((r): Action => ({ type: 'endRun', runId: r.id })))
    expect(items(ended)).toHaveLength(2)
    expect(items(ended, 1)).toEqual([])
    expect(items(toDay(ended, 1))).toEqual([])
    expect(ended.xp).toBe(s.xp)
    expect(ended.accomplishments).toEqual([])
    expect(progressGrid(ended, 1).groups.flatMap((g) => g.rows.map((r) => r.name))).toContain('A calmer house')
  })

  it('leaves a rest day empty, and undoing the rest brings its spells back', () => {
    const s = run(player(), HOUSE, DRY)
    const rest = run(s, { type: 'setRest', date: s.today, on: true })
    expect(items(rest)).toEqual([])
    expect(names(run(rest, { type: 'setRest', date: s.today, on: false }))).toEqual(names(s))
    const ahead = toDay(run(castAll(s), { type: 'setRest', date: addDays(s.today, 1), on: true }), 1)
    expect(items(ahead)).toEqual([])
    expect(names(toDay(ahead, 2)).sort()).toEqual([...stepNames(2), 'No alcohol'].sort())
  })

  it('isn’t the player preparing for tomorrow', () => {
    const s = castAll(run(player(), HOUSE, DRY))
    expect(items(s, 1)).toHaveLength(2)
    expect(getDay(s, s.today).ahead).toBeFalsy()
  })

  it('knows which day a step is on, and survives saving', () => {
    const s = castAll(run(player(), HOUSE, DRY))
    expect(dayOfStep(s.runs[0], 'drawer')).toBe(5)
    expect(isWhole(s)).toBe(true)
    const { runs: _, ...older } = s
    // Loading moves on to the real date, which fills it.
    expect(hydrate(JSON.parse(JSON.stringify(s)))?.runs.map((r) => ({ ...r, filledFor: null }))).toEqual(s.runs.map((r) => ({ ...r, filledFor: null })))
    expect(hydrate(JSON.parse(JSON.stringify(older)))?.runs).toEqual([])
  })
})
