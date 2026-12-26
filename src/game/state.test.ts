import { describe, expect, it } from 'vitest'
import { CANTRIPS, RETIRED_CANTRIPS, SPELLS } from './catalog'
import { VARIATIONS } from './interests'
import { LEVELS, levelForXp, levelInfo } from './config'
import { addDays } from './date'
import {
  canSwap, capacity, castLimit, concentratingOn, emptyDay, freeSlots, getDay, hasCast, initialState, lastSpells, levelReady, preparedLater, reducer, suggestedTarget, suggestions, targetLabel, timerElapsed, ownCantrips, totals,
  type Action,
} from './state'
import { hydrate, looksLikeSave } from './storage'
import type { GameState } from './types'

const NOW = new Date(2026, 2, 1, 12).getTime()
const DAY = 24 * 60 * 60 * 1000
const at = (n: number) => NOW + n * DAY

const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const fresh = () => initialState(NOW)
const items = (s: GameState, date = s.today) => getDay(s, date).items
const cantrips = (s: GameState) => getDay(s, s.today).cantrips
const add = (s: GameState, name: string, prepare: boolean | string = true, extra = {}) =>
  run(s, { type: 'addSpell', spell: { name, ...extra }, prepare: prepare === true ? s.today : prepare || undefined })
const cast = (s: GameState, i = 0) => run(s, { type: 'toggleItem', itemId: items(s)[i].id })
const tomorrow = (s: GameState) => addDays(s.today, 1)
const atLevel = (level: number): GameState => ({ ...fresh(), level, xp: levelInfo(level).xp })

describe('levels', () => {
  it('grants each level at its threshold and not one point below', () => {
    for (const row of LEVELS.slice(1)) {
      expect(levelForXp(row.xp)).toBe(row.level)
      expect(levelForXp(row.xp - 1)).toBe(row.level - 1)
    }
    expect([2, 3, 4, 5, 10, 15, 20].map((l) => levelInfo(l).xp)).toEqual([30, 80, 200, 420, 2650, 8250, 18350])
  })
})

describe('first session and XP', () => {
  it('lets a new player prepare one priority at once', () => {
    const s = add(add(fresh(), 'Call the dentist'), 'Second')
    expect(items(s).map((i) => i.name)).toEqual(['Call the dentist'])
    expect(s.spells).toHaveLength(2)
  })

  it('gives XP for every spell and cantrip, and undo takes it back', () => {
    let s = add(add(atLevel(10), 'A'), 'B')
    s = run(s, { type: 'enroll', cantripId: 'bed' })
    const start = s.xp
    const seen = [
      (s = cast(s)),
      (s = cast(s, 1)),
      (s = run(s, { type: 'toggleCantrip', cantripId: 'bed' })),
    ].map((x) => x.xp - start)
    expect(seen).toEqual([10, 25, 27])
    s = run(s, { type: 'toggleCantrip', cantripId: 'bed' })
    expect(cast(cast(s), 1).xp).toBe(start)
  })

  it('keeps things logged under Also done, with their XP', () => {
    let s = add(fresh(), 'A')
    const extras = [{ id: 'x', name: 'Fixed the gate', spellId: null }]
    s = { ...s, xp: 2, days: { ...s.days, [s.today]: { ...getDay(s, s.today), extras } } }
    s = cast(s)
    expect([s.xp, totals(s).extras, getDay(s, s.today).extras]).toEqual([17, 1, extras])
    expect(cast(s).xp).toBe(2)
  })

  it('does not reach level 2 in one day of everything', () => {
    let s = run(cast(add(fresh(), 'A')), { type: 'enroll', cantripId: 'bed' }, { type: 'enroll', cantripId: 'counters' })
    s = run(s, { type: 'toggleCantrip', cantripId: 'bed' }, { type: 'toggleCantrip', cantripId: 'counters' })
    expect([s.xp, s.level]).toEqual([19, 1])
  })

  it('keeps a level waiting until it is claimed', () => {
    const ready = cast(add({ ...fresh(), xp: 20 }, 'A'))
    expect([ready.xp, ready.level, capacity(ready), levelReady(ready), ready.levelLog.length]).toEqual([35, 1, 1, true, 1])
    const later = run(ready, { type: 'tick', now: NOW + 5 * 864e5 })
    expect([later.level, levelReady(later)]).toEqual([1, true])
    const up = run(later, { type: 'claimLevel' })
    expect([up.level, capacity(up), levelReady(up), up.levelLog[1]]).toEqual([2, 2, false, { level: 2, date: up.today }])
    expect(run(up, { type: 'claimLevel' })).toBe(up)
  })

  it('stops waiting when the cast that reached it is undone', () => {
    const undone = cast(cast(add({ ...fresh(), xp: 20 }, 'A')))
    expect([undone.xp, undone.level, levelReady(undone)]).toEqual([20, 1, false])
  })

  it('takes back a claimed level that the undone cast caused, and gives it back without asking again', () => {
    const up = run(cast(add({ ...fresh(), xp: 20 }, 'A')), { type: 'claimLevel' })
    const undone = cast(up)
    expect([undone.xp, undone.level, capacity(undone), undone.levelLog.length]).toEqual([20, 1, 1, 1])
    const again = cast(undone)
    expect([again.level, levelReady(again), again.levelLog.length]).toEqual([2, false, 2])
  })

  it('claims two waiting levels one at a time', () => {
    let s = run(cast(add({ ...fresh(), xp: 80 }, 'A')), { type: 'claimLevel' })
    expect([s.level, levelReady(s)]).toEqual([2, true])
    s = run(s, { type: 'claimLevel' })
    expect([s.level, levelReady(s)]).toEqual([3, false])
  })

  it('keeps XP from earlier days when the date changes or a spell is deleted', () => {
    let s = cast(add(fresh(), 'A'))
    s = run(s, { type: 'deleteSpell', id: s.spells[0].id }, { type: 'tick', now: at(1) }, { type: 'tick', now: at(2) })
    expect(s.xp).toBe(15)
  })
})

describe('slots', () => {
  it('keeps a spent slot spent while a pending spell is swapped', () => {
    let s = atLevel(3)
    s = add(add(add(s, 'A'), 'B'), 'C')
    s = cast(s)
    expect(freeSlots(s, s.today)).toBe(0)
    s = run(s, { type: 'unprepare', date: s.today, itemId: items(s)[0].id })
    expect(items(s)).toHaveLength(3)
    s = run(s, { type: 'unprepare', date: s.today, itemId: items(s)[1].id })
    s = add(s, 'D')
    expect(items(s).map((i) => i.name)).toEqual(['A', 'C', 'D'])
    expect(items(s)[0].done).toBe(true)
  })

  it('never deletes commitments when the preferred limit drops', () => {
    let s = add(add(atLevel(3), 'A'), 'B')
    s = run(s, { type: 'setLimit', limit: 1 })
    expect(items(s)).toHaveLength(2)
    expect(freeSlots(s, s.today)).toBe(0)
  })
})

describe('dates', () => {
  it('leaves today alone when tomorrow is prepared, and activates it once', () => {
    let s = add(atLevel(3), 'A')
    const tomorrow = addDays(s.today, 1)
    s = add(s, 'B', tomorrow)
    expect(items(s).map((i) => i.name)).toEqual(['A'])
    s = run(s, { type: 'tick', now: at(1) }, { type: 'tick', now: at(1) })
    expect(items(s).map((i) => i.name)).toEqual(['B'])
  })

  it('does not punish or flood after a missed week', () => {
    let s = add(fresh(), 'Pay rent', true, { due: '2026-03-01' })
    s = add(s, 'Read', false)
    const xp = s.xp
    s = run(s, { type: 'tick', now: at(7) })
    expect(s.xp).toBe(xp)
    expect(getDay(s, s.today)).toEqual(emptyDay(s.today))
    expect(suggestions(s, s.today).last).toMatchObject([{ name: 'Pay rent' }])
  })

  it('keeps a cast spell to prepare again, and puts nothing on a day by itself', () => {
    let s = add(add(cast(add(fresh(), 'Read')), 'Walk', false), 'Sketch', false)
    s = run(s, { type: 'tick', now: at(1) })
    expect(items(s)).toEqual([])
    expect(Object.values(suggestions(s, s.today)).flat().map((x) => x.name)).toEqual(['Read', 'Walk', 'Sketch'])
  })

  it('meets a due date by casting, and undo puts it back', () => {
    const s = cast(add(fresh(), 'Pay rent', true, { due: '2026-03-02' }))
    expect(s.spells[0].due).toBeNull()
    expect(suggestions(s, '2026-03-02').due).toEqual([])
    expect(cast(s).spells[0].due).toBe('2026-03-02')
  })

  it('keeps past names and targets when a spell is edited', () => {
    const tiers = ['2 pages', '5 pages', '10 pages']
    let s = add(run(atLevel(8), { type: 'setAbility', id: 'ladders', on: true }), 'Read', true, { tiers })
    s = cast(s)
    s = run(s, { type: 'tick', now: at(1) })
    s = run(s, { type: 'updateSpell', id: s.spells[0].id, patch: { name: 'Novel', target: 3 } })
    expect(items(s, '2026-03-01')[0]).toMatchObject({ name: 'Read', target: '2 pages' })
  })
})

describe('a save from when spells repeated', () => {
  const earlier = () => {
    const s = JSON.parse(JSON.stringify(run(cast(add(fresh(), 'Read')), { type: 'tick', now: at(3) })))
    s.spells[0] = { ...s.spells[0], recurrence: { kind: 'daily' }, doneOn: null }
    s.spells.push({ ...s.spells[0], id: 'once', name: 'Call the dentist', recurrence: { kind: 'none' }, doneOn: '2026-03-02' })
    for (const day of Object.values<Record<string, unknown>>(s.days)) day.routines = [{ spellId: s.spells[0].id, name: 'Read', done: false, doneAt: null }]
    return s
  }

  it('keeps every spell and what was done, without the repeats or missed days', () => {
    const old = earlier()
    const s = hydrate(old, at(3))
    expect(s.spells.map((x) => [x.name, x.archived])).toEqual([['Read', false], ['Call the dentist', true]])
    expect(items(s, '2026-03-01')).toEqual(old.days['2026-03-01'].items)
    expect(s.xp).toBe(old.xp)
    expect(JSON.stringify(s)).not.toMatch(/recurrence|routines/)
    expect(hydrate(JSON.parse(JSON.stringify(s)), at(3))).toEqual(s)
  })
})

describe('a starter spell whose note only said its name again', () => {
  it.each([
    ['10 pages read', ''],
    ['The blue book', 'The blue book'],
  ])('turns the note %j into %j', (notes, kept) => {
    const old = JSON.parse(JSON.stringify(run(atLevel(1), { type: 'addFromBook', catalogId: 'read' })))
    old.spells[0].notes = notes
    expect(hydrate(old, NOW).spells[0].notes).toBe(kept)
  })
})

describe('a save from when Read and Walk had difficulty targets', () => {
  it.each([
    ['read', 'reading', 'Read', 'The chosen number of pages read', '10 pages'],
    ['walk', 'walking', 'Walk', 'The chosen number of minutes walked', '20 minutes'],
  ])('moves the chosen target of %s into the name and keeps what was done', (catalogId, ladder, name, notes, target) => {
    let s = run(atLevel(3), { type: 'addFromBook', catalogId, prepare: '2026-03-01' })
    s = run(cast(s), { type: 'prepare', date: '2026-03-02', spellId: s.spells[0].id })
    const old = JSON.parse(JSON.stringify(s))
    Object.assign(old.spells[0], { name, notes, ladder, target: 3 })
    for (const day of Object.values<{ items: object[] }>(old.days)) for (const i of day.items) Object.assign(i, { name, target, tier: 3 })

    const next = hydrate(old, NOW)
    expect(next.spells[0]).toMatchObject({ name: `${name} ${target}`, notes: '', target: 1 })
    expect(next.spells[0]).not.toHaveProperty('ladder')
    expect(items(next, '2026-03-01')).toEqual(old.days['2026-03-01'].items)
    expect(items(next, '2026-03-02')[0]).toMatchObject({ name: `${name} ${target}`, target: null, tier: null })
    expect(next.xp).toBe(old.xp)
    expect(hydrate(JSON.parse(JSON.stringify(next)), NOW)).toEqual(next)
  })
})

describe('cantrips', () => {
  it('knows no more than the level allows', () => {
    const s = run(fresh(), { type: 'enroll', cantripId: 'bed' }, { type: 'enroll', cantripId: 'counters' }, { type: 'enroll', cantripId: 'stretch' })
    expect(cantrips(s).map((c) => c.cantripId)).toEqual(['bed', 'counters'])
  })

  it('starts a replacement tomorrow once the old one is done', () => {
    let s = run(fresh(), { type: 'enroll', cantripId: 'bed' }, { type: 'enroll', cantripId: 'counters' })
    s = run(s, { type: 'toggleCantrip', cantripId: 'bed' }, { type: 'unenroll', cantripId: 'bed' }, { type: 'enroll', cantripId: 'stretch' })
    expect(cantrips(s).map((c) => c.cantripId)).toEqual(['bed', 'counters'])
    s = run(s, { type: 'tick', now: at(1) })
    expect(cantrips(s).map((c) => c.cantripId)).toEqual(['counters', 'stretch'])
  })

  it('exchanges a pending one immediately', () => {
    let s = run(fresh(), { type: 'enroll', cantripId: 'bed' }, { type: 'enroll', cantripId: 'counters' })
    s = run(s, { type: 'unenroll', cantripId: 'bed' }, { type: 'enroll', cantripId: 'stretch' })
    expect(cantrips(s).map((c) => c.cantripId)).toEqual(['counters', 'stretch'])
  })
})

describe('a save from when cantrips had weekdays', () => {
  it('keeps the cantrip and shows it every day', () => {
    const old = JSON.parse(JSON.stringify(run(fresh(), { type: 'enroll', cantripId: 'bed' })))
    old.cantrips[0].days = [3]
    const s = hydrate(old, at(1))
    expect(s.cantrips[0]).not.toHaveProperty('days')
    expect(cantrips(s).map((c) => c.cantripId)).toEqual(['bed'])
  })
})

describe('concentration', () => {
  const focus = (s: GameState, i = 0) => run(s, { type: 'concentrate', itemId: items(s)[i].id })

  it('holds one spell at a time and ends when it is cast', () => {
    let s = add(add(atLevel(3), 'A'), 'B')
    s = focus(focus(s), 1)
    expect(concentratingOn(s)?.name).toBe('B')
    s = cast(s, 0)
    expect(concentratingOn(s)?.name).toBe('B')
    s = cast(s, 1)
    expect(s.concentration).toBeNull()
  })

  it('counts up through a pause and while the app is closed', () => {
    let s = focus(add(fresh(), 'A'))
    expect(s.concentration?.timer).toBeNull()
    s = run(s, { type: 'runTimer', now: NOW })
    s = hydrate(JSON.parse(JSON.stringify(s)), NOW + 60_000)
    expect(timerElapsed(s, NOW + 60_000)).toBe(60_000)
    s = run(s, { type: 'pauseTimer', now: NOW + 60_000 })
    expect(timerElapsed(s, NOW + 90_000)).toBe(60_000)
    s = run(s, { type: 'runTimer', now: NOW + 90_000 })
    expect(timerElapsed(s, NOW + 100_000)).toBe(70_000)
  })

  it('leaves no time in history', () => {
    const plain = cast(add(fresh(), 'A'))
    const s = cast(run(focus(add(fresh(), 'A')), { type: 'runTimer', now: NOW }))
    expect(Object.keys(items(s)[0])).toEqual(Object.keys(items(plain)[0]))
    expect(s.concentration).toBeNull()
  })

  it('ends when the spell is removed or the day is over', () => {
    const s = focus(add(fresh(), 'A'))
    expect(run(s, { type: 'unprepare', date: s.today, itemId: items(s)[0].id }).concentration).toBeNull()
    expect(run(s, { type: 'tick', now: at(1) }).concentration).toBeNull()
  })
})

describe('rituals', () => {
  it('costs a slot and can be cast unticked', () => {
    const s = cast(add(fresh(), 'Renew passport', true, { checklist: ['Passport', 'Tickets'] }))
    expect(freeSlots(s, s.today)).toBe(0)
    expect(items(s)[0]).toMatchObject({ done: true, checklist: [{ done: false }, { done: false }] })
  })

  it('starts each occurrence unticked', () => {
    let s = add(atLevel(3), 'Bins', true, { checklist: ['Bags'] })
    s = run(s, { type: 'tickItem', date: s.today, itemId: items(s)[0].id, index: 0 })
    expect(items(s)[0].checklist).toEqual([{ text: 'Bags', done: true }])
    s = run(cast(s), { type: 'tick', now: at(7) }, { type: 'prepare', date: '2026-03-08', spellId: s.spells[0].id })
    expect(items(s)[0].checklist).toEqual([{ text: 'Bags', done: false }])
    expect(items(s, '2026-03-01')[0].checklist).toEqual([{ text: 'Bags', done: true }])
  })

  it('opens a save from before checklists existed', () => {
    const s = add(fresh(), 'Old', false)
    const old = JSON.parse(JSON.stringify(s))
    delete old.spells[0].checklist
    delete old.concentration
    expect(hydrate(old, NOW)).toEqual(s)
  })
})

describe('custom ladders', () => {
  const TIERS = ['1 song', '3 songs', 'A whole set']
  const guitar = () => {
    const s = run(atLevel(8), { type: 'setAbility', id: 'ladders', on: true })
    return add(s, 'Guitar', false, { tiers: TIERS })
  }
  const practise = (s: GameState, n: number) => {
    const day = run(s, { type: 'tick', now: at(n) })
    return cast(run(day, { type: 'prepare', date: day.today, spellId: day.spells[0].id }))
  }

  it('suggests only the next tier, after three completions', () => {
    let s = guitar()
    for (let n = 0; n < 2; n++) s = practise(s, n)
    expect(suggestedTarget(s, s.spells[0])).toBeNull()
    for (let n = 2; n < 5; n++) s = practise(s, n)
    expect(items(s)[0].target).toBe('1 song')
    expect(suggestedTarget(s, s.spells[0])).toBe(2)
    s = run(s, { type: 'updateSpell', id: s.spells[0].id, patch: { target: 3 } })
    for (let n = 5; n < 9; n++) s = practise(s, n)
    expect(suggestedTarget(s, s.spells[0])).toBeNull()
  })

  it('keeps the old ladder and past targets when it is edited', () => {
    let s = practise(guitar(), 0)
    s = run(s, { type: 'updateSpell', id: s.spells[0].id, patch: { tiers: ['2 songs'], target: 1 } })
    expect(items(s)[0].target).toBe('1 song')
    expect(s.spells[0].pastTiers).toEqual([{ tiers: TIERS, until: '2026-03-01' }])
    expect(items(practise(s, 1))[0].target).toBe('2 songs')
  })

  it('holds nine tiers at most', () => {
    const s = run(guitar(), { type: 'updateSpell', id: 'x', patch: {} })
    const many = Array.from({ length: 12 }, (_, i) => `${i + 1} songs`)
    expect(run(s, { type: 'updateSpell', id: s.spells[0].id, patch: { tiers: many } }).spells[0].tiers).toHaveLength(9)
  })

  it('goes quiet when turned off and comes back whole', () => {
    const off = run(guitar(), { type: 'setAbility', id: 'ladders', on: false })
    expect(targetLabel(off, off.spells[0])).toBeNull()
    const on = run(off, { type: 'setAbility', id: 'ladders', on: true })
    expect(targetLabel(on, on.spells[0])).toBe('1 song')
  })
})

describe('the debug level up', () => {
  it('readies one more level each time, then stops at the last', () => {
    let s = run(fresh(), { type: 'debugLevelUp' })
    expect([s.level, s.xp, levelReady(s)]).toEqual([1, 30, true])
    for (let i = 0; i < 30; i++) s = run(s, { type: 'debugLevelUp' })
    expect([s.level, s.xp]).toEqual([1, levelInfo(20).xp])
    for (let i = 0; i < 30; i++) s = run(s, { type: 'claimLevel' })
    expect([s.level, s.levelLog.length]).toEqual([20, 20])
  })

  it('leaves today\'s XP still to earn', () => {
    const s = cast(add(run(fresh(), { type: 'debugLevelUp' }), 'A'))
    expect(s.xp).toBe(45)
  })
})

describe('the debug level picker', () => {
  const set = (level: number): Action => ({ type: 'debugSetLevel', level })

  it('goes straight to the last level with nothing left to claim', () => {
    const s = run(fresh(), set(20))
    expect([s.level, s.xp, levelReady(s), s.levelLog.length]).toEqual([20, levelInfo(20).xp, false, 20])
  })

  it('keeps the level when something cast before it is undone', () => {
    const s = run(cast(add(fresh(), 'A')), set(20))
    expect(s.xp).toBe(levelInfo(20).xp + 15)
    expect(run(s, { type: 'toggleItem', itemId: items(s)[0].id, now: NOW })).toMatchObject({ level: 20, xp: levelInfo(20).xp })
  })

  it('goes back down, where the next level is claimed and its abilities offered again', () => {
    const high = run(fresh(), set(20), { type: 'setAbility', id: 'archmage', on: true })
    const s = run(high, set(3))
    expect([s.level, s.levelLog.length, s.abilities]).toEqual([3, 3, {}])
    const ready = run(s, { type: 'debugLevelUp' })
    expect([ready.level, levelReady(ready)]).toEqual([3, true])
  })
})

describe('the debug next day', () => {
  const next: Action = { type: 'debugNextDay', now: NOW }

  it('moves to the plan made for tomorrow', () => {
    const s = run(add(fresh(), 'A', '2026-03-02'), next)
    expect([s.today, items(s).map((i) => i.name)]).toEqual(['2026-03-02', ['A']])
  })

  it('stays ahead when the app checks the real date or is reopened', () => {
    const s = run(fresh(), next, next, { type: 'tick', now: NOW })
    expect(s.today).toBe('2026-03-03')
    expect(hydrate(JSON.parse(JSON.stringify(s)), NOW).today).toBe('2026-03-03')
    expect(run(s, { type: 'tick', now: at(1) }).today).toBe('2026-03-04')
  })
})

describe('the first version\'s save', () => {
  const old = {
    version: 1,
    xpBanked: 500,
    spells: [
      { id: 'a', name: 'Move your body', tier: 1, ritual: true },
      { id: 'b', name: 'Make the bed', tier: 0, ritual: true },
      { id: 'c', name: 'Water the fern', tier: 0 },
    ],
    today: { date: '2026-03-01', xpEarned: 15, prepared: [{ id: 'p', spellId: 'a', name: 'Move your body', tier: 1, done: true }] },
    history: [],
  }

  it('keeps tasks, today and the earned level', () => {
    const s = hydrate(old, NOW)
    expect(s.level).toBe(3)
    expect(s.onboarded).toBe(true)
    expect(s.spells.map((x) => x.name)).toEqual(['Move your body', 'Water the fern'])
    expect(cantrips(s).map((c) => c.cantripId)).toEqual(['bed'])
    expect(items(s)[0]).toMatchObject({ name: 'Move your body', done: true })
  })

  it('can undo today without losing the earned level', () => {
    const s = hydrate(old, NOW)
    expect([s.xp, cast(s).xp, cast(s).level]).toEqual([90, 80, 3])
  })

  it('refuses a file that is not a save', () => {
    expect(looksLikeSave({ hello: 1 })).toBe(false)
  })
})

describe('a save from when XP came once a day', () => {
  const earlier = (level: number, xp: number) => {
    const { balance: _, ...rest } = cast(add(atLevel(level), 'A'))
    return { ...rest, level, xp }
  }

  it('keeps the level and the progress into it, and pays today once', () => {
    const s = hydrate(earlier(8, 750), NOW)
    expect([s.level, s.xp]).toEqual([8, 1500 + 275 + 15])
    expect(hydrate(JSON.parse(JSON.stringify(s)), NOW)).toEqual(s)
    expect(cast(s).level).toBe(8)
  })

  it('keeps every level', () => {
    for (const { level } of LEVELS) {
      const s = hydrate(earlier(level, [0, 10, 50, 120, 210, 300, 420, 600, 900, 1200, 1500, 1800, 2100, 2400, 2700, 3000, 3650, 4200, 4800, 5400][level - 1]), NOW)
      expect(s.level).toBe(level)
    }
  })
})

describe('swapping', () => {
  it('puts another spell in the same day\'s slot', () => {
    const s = add(add(fresh(), 'Read'), 'Fix the bike', false)
    const next = run(s, { type: 'swap', date: s.today, itemId: items(s)[0].id, spellId: s.spells[1].id })
    expect(items(next).map((i) => i.name)).toEqual(['Fix the bike'])
  })

  it('changes nothing when the spell cannot go there, so nothing is lost', () => {
    const s = add({ ...atLevel(2), preferredLimit: null }, 'Read')
    const two = add(s, 'Walk')
    const over = { ...two, preferredLimit: 1 }
    const third = add(over, 'Fix the bike', false)
    const swap: Action = { type: 'swap', date: s.today, itemId: items(third)[0].id, spellId: third.spells[2].id }
    expect(run(third, swap)).toBe(third)
  })

  it('leaves a cast spell alone', () => {
    const s = add(cast(add(fresh(), 'Read')), 'Fix the bike', false)
    expect(run(s, { type: 'swap', date: s.today, itemId: items(s)[0].id, spellId: s.spells[1].id })).toBe(s)
  })
})

describe("the player's list of cantrips", () => {
  const save = (cantripId: string, on = true): Action => ({ type: 'saveCantrip', cantripId, on })
  const enroll = (cantripId: string): Action => ({ type: 'enroll', cantripId })
  const off = (cantripId: string): Action => ({ type: 'unenroll', cantripId, keep: true })
  const list = (s: GameState) => ownCantrips(s).map((c) => [c.id, c.on, c.tomorrow])

  it('keeps any number, off and not on Today', () => {
    const s = run(fresh(), save('bed'), save('counters'), save('stretch'), save('bed'), save('nonsense'))
    expect(list(s)).toEqual([['bed', false, null], ['counters', false, null], ['stretch', false, null]])
    expect(cantrips(s)).toEqual([])
  })

  it('keeps every one in its place as they are turned on and off', () => {
    let s = run(fresh(), save('bed'), save('stretch'), enroll('stretch'), enroll('counters'))
    expect(list(s)).toEqual([['bed', false, null], ['stretch', true, null], ['counters', true, null]])
    s = run(s, off('stretch'), enroll('bed'))
    expect(list(s)).toEqual([['bed', true, null], ['stretch', false, null], ['counters', true, null]])
    expect(cantrips(s).map((c) => c.cantripId)).toEqual(['counters', 'bed'])
  })

  it('says when a change waits for tomorrow', () => {
    const s = run(fresh(), save('stretch'), enroll('bed'), enroll('counters'), { type: 'toggleCantrip', cantripId: 'bed' }, off('bed'), enroll('stretch'))
    expect(list(s)).toEqual([['stretch', true, 'starts'], ['bed', false, 'stops'], ['counters', true, null]])
  })

  it('takes one off Today when it is removed', () => {
    const s = run(fresh(), enroll('bed'), save('bed', false))
    expect(list(s)).toEqual([])
    expect(cantrips(s)).toEqual([])
  })

  it('remembers the choice made for one when it is turned on again', () => {
    const s = run(fresh(), { type: 'enroll', cantripId: 'flashcards', option: '10 cards' }, off('flashcards'), enroll('flashcards'))
    expect(cantrips(s).map((c) => c.name)).toEqual(['Review flashcards (10 cards)'])
  })

  it('lists the ones that were on in a save from before the list kept them', () => {
    const { savedCantrips: _, ...older } = run(fresh(), enroll('bed'))
    expect(list(hydrate(older, NOW))).toEqual([['bed', true, null]])
  })
})

describe('cantrips the player writes', () => {
  const write = (name: string, limit = 1, cantripId = 'mine'): Action => ({ type: 'writeCantrip', cantripId, name, limit })
  const on: Action = { type: 'enroll', cantripId: 'mine' }
  const tap: Action = { type: 'toggleCantrip', cantripId: 'mine' }
  const remove: Action = { type: 'saveCantrip', cantripId: 'mine', on: false }
  const reload = (s: GameState) => hydrate(JSON.parse(JSON.stringify(s)), NOW)

  it('joins the list, up to its own limit, and pays like any other', () => {
    let s = run(fresh(), write('  Practice one song ', 5), on)
    expect(ownCantrips(s)).toMatchObject([{ id: 'mine', name: 'Practice one song', on: true, written: true }])
    for (let i = 0; i < 7; i++) s = run(s, tap)
    expect([cantrips(s)[0].times, s.xp]).toEqual([5, 6])
    expect(reload(s)).toEqual(s)
  })

  it('needs a name, and never takes the place of a starter one', () => {
    expect(run(fresh(), write('  ')).writtenCantrips).toEqual([])
    expect(run(fresh(), write('Mine', 1, 'bed')).writtenCantrips).toEqual([])
  })

  it('takes a new name at once, but not where it is already done', () => {
    const s = run(fresh(), write('Sing'), on)
    expect(cantrips(run(s, write('Hum')))[0].name).toBe('Hum')
    expect(cantrips(run(s, tap, write('Hum')))[0].name).toBe('Sing')
    expect(ownCantrips(run(s, write('Hum')))).toHaveLength(1)
  })

  it('is gone once deleted, but not from the history, and frees its place tomorrow', () => {
    const members = [{ kind: 'cantrip' as const, id: 'mine' }, { kind: 'cantrip' as const, id: 'bed' }]
    const listed = { ...run(fresh(), write('Sing'), on, { type: 'enroll', cantripId: 'bed' }), books: [{ id: 'c', name: 'C', members }] }
    const s = run(listed, tap, remove)
    expect([s.writtenCantrips, ownCantrips(s).map((c) => c.id), s.books[0].members.map((m) => m.id)]).toEqual([[], ['bed'], ['bed']])
    expect([cantrips(s).find((c) => c.done)?.name, s.xp]).toEqual(['Sing', 2])
    const next = run(s, write('Hum', 1, 'other'), { type: 'enroll', cantripId: 'other' })
    expect(ownCantrips(next).find((c) => c.id === 'other')?.tomorrow).toBe('starts')
    expect(cantrips(hydrate(reload(next), at(1))).map((c) => c.name)).toEqual(['Make the bed', 'Hum'])
  })

  it('reads a save from before there were any', () => {
    const { writtenCantrips: _, ...older } = run(fresh(), { type: 'enroll', cantripId: 'bed' })
    expect(reload(older as GameState).writtenCantrips).toEqual([])
  })
})

describe('starter suggestions', () => {
  it('keeps a cantrip that is no longer suggested for a player who has it', () => {
    const known = run(fresh(), { type: 'enroll', cantripId: 'flashcards' })
    const s = hydrate(JSON.parse(JSON.stringify(known)), at(1))
    expect(cantrips(s).map((c) => c.name)).toEqual(['Review flashcards (5 cards)'])
  })

  it('keeps one that was too big, with its limit and history, beside the small one', () => {
    const had = run(fresh(), { type: 'enroll', cantripId: 'dishes' }, { type: 'toggleCantrip', cantripId: 'dishes' }, { type: 'toggleCantrip', cantripId: 'dishes' })
    const s = run(hydrate(JSON.parse(JSON.stringify(had)), NOW), { type: 'enroll', cantripId: 'dish' })
    expect(cantrips(s).map((c) => [c.name, c.times ?? 0])).toEqual([['Do the dishes', 2], ['Wash one dish', 0]])
    expect([s.xp, castLimit(s, 'dishes')]).toEqual([4, 3])
  })

  it('never uses an id twice', () => {
    const ids = [...CANTRIPS, ...RETIRED_CANTRIPS, ...SPELLS, ...VARIATIONS].map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('bringing spells to the next day', () => {
  const names = (s: GameState, date: string) => items(s, date).map((i) => i.name)
  const ids = (s: GameState, date: string) => lastSpells(s, date)?.spells.map((x) => x.id) ?? []

  it('brings cast and uncast spells alike, uncast again and with when to do them', () => {
    let s = add(add(atLevel(10), 'Read', true, { checklist: ['Find the book'] }), 'Walk')
    s = run(s, { type: 'setCue', date: s.today, itemId: items(s)[0].id, cue: 'After dinner' })
    s = run(s, { type: 'tickItem', date: s.today, itemId: items(s)[0].id, index: 0 })
    s = cast(s)
    const xp = s.xp
    s = run(s, { type: 'carryOver', date: tomorrow(s), spellIds: ids(s, tomorrow(s)) })
    expect(names(s, tomorrow(s))).toEqual(['Read', 'Walk'])
    expect(items(s, tomorrow(s))[0]).toMatchObject({ done: false, cue: 'After dinner', checklist: [{ done: false }] })
    expect(items(s)).toHaveLength(2)
    // Only what preparing for tomorrow gives.
    expect(s.xp).toBe(xp + 2)
  })

  it('never brings anything by itself, and offers the last day with spells', () => {
    let s = add(atLevel(10), 'Read')
    const from = s.today
    s = run(s, { type: 'tick', now: at(3) })
    expect(items(s)).toEqual([])
    expect(lastSpells(s, s.today)).toMatchObject({ from, spells: [{ name: 'Read' }] })
  })

  it('leaves out archived spells, and does not go past the slots or add one twice', () => {
    let s = add(add(atLevel(10), 'Read'), 'Walk')
    s = cast(s)
    s = run(s, { type: 'updateSpell', id: s.spells[0].id, patch: { archived: true } })
    expect(lastSpells(s, tomorrow(s))?.spells.map((x) => x.name)).toEqual(['Walk'])

    let full = run(add(add(add(atLevel(10), 'A'), 'B'), 'C'), { type: 'setLimit', limit: 2 })
    full = run(full, { type: 'carryOver', date: tomorrow(full), spellIds: ids(full, tomorrow(full)) })
    full = run(full, { type: 'carryOver', date: tomorrow(full), spellIds: ids(full, tomorrow(full)) })
    expect(names(full, tomorrow(full))).toEqual(['A', 'B'])
  })

  it('puts them first in the picker, without a separate place for the uncast', () => {
    let s = add(add(add(atLevel(10), 'Read'), 'Walk'), 'Sketch', false)
    s = cast(s)
    const offered = suggestions(s, tomorrow(s))
    expect(offered.last.map((x) => x.name)).toEqual(['Read', 'Walk'])
    expect(offered.rest.map((x) => x.name)).toEqual(['Sketch'])
  })
})

describe('swapping', () => {
  it('puts the new spell where the old one was', () => {
    let s = add(add(add(add(atLevel(10), 'A'), 'B'), 'C'), 'New', false)
    const id = s.spells.find((x) => x.name === 'New')!.id
    s = run(s, { type: 'swap', date: s.today, itemId: items(s)[1].id, spellId: id })
    expect(items(s).map((i) => i.name)).toEqual(['A', 'New', 'C'])
    s = run(s, { type: 'addFromBook', catalogId: 'walk', prepare: s.today, replace: items(s)[0].id })
    expect(items(s).map((i) => i.name)).toEqual(['Walk 10 minutes', 'New', 'C'])
  })
})

describe('the level frame', () => {
  it('starts as metal, for new players and for saves from before it', () => {
    const { frame: _, ...settings } = { ...fresh().settings, reduceMotion: true }
    expect(fresh().settings.frame).toBe('metal')
    expect(hydrate({ ...fresh(), settings }, NOW).settings).toMatchObject({ reduceMotion: true, frame: 'metal' })
  })

  it('is kept when another setting changes', () => {
    const s = run(fresh(), { type: 'setFrame', frame: 'book' }, { type: 'setReduceMotion', value: true })
    expect(s.settings).toMatchObject({ reduceMotion: true, frame: 'book' })
  })
})

it('drops the planning time from a save that has one, and keeps the rest', () => {
  const s = add(fresh(), 'Read')
  expect(hydrate({ ...s, planWhen: 'morning' }, NOW)).toEqual(hydrate(s, NOW))
  expect(hydrate({ ...s, planWhen: 'morning' }, NOW)).not.toHaveProperty('planWhen')
})

describe('XP for preparing for tomorrow', () => {

  it('gives 2 XP once, and takes it back when nothing is left there', () => {
    let s = add(add(atLevel(10), 'A', false), 'B', false)
    const start = s.xp
    s = run(s, { type: 'prepare', date: tomorrow(s), spellId: s.spells[0].id })
    expect(s.xp).toBe(start + 2)
    s = run(s, { type: 'prepare', date: tomorrow(s), spellId: s.spells[1].id })
    expect(s.xp).toBe(start + 2)
    s = run(s, { type: 'unprepare', date: tomorrow(s), itemId: items(s, tomorrow(s))[0].id })
    expect(s.xp).toBe(start + 2)
    s = run(s, { type: 'unprepare', date: tomorrow(s), itemId: items(s, tomorrow(s))[0].id })
    expect(s.xp).toBe(start)
  })

  it('counts carrying over and moving a spell to tomorrow', () => {
    const s = add(atLevel(10), 'A')
    expect(run(s, { type: 'carryOver', date: tomorrow(s), spellIds: [s.spells[0].id] }).xp).toBe(s.xp + 2)
    expect(run(s, { type: 'reschedule', itemId: items(s)[0].id, to: tomorrow(s) }).xp).toBe(s.xp + 2)
  })

  it('is kept once the day is over, and can be earned again the next day', () => {
    let s = add(atLevel(10), 'A', false)
    const start = s.xp
    s = run(s, { type: 'prepare', date: tomorrow(s), spellId: s.spells[0].id }, { type: 'tick', now: at(1) })
    expect(s.xp).toBe(start + 2)
    s = run(s, { type: 'unprepare', date: s.today, itemId: items(s)[0].id })
    expect(s.xp).toBe(start + 2)
    expect(run(s, { type: 'prepare', date: tomorrow(s), spellId: s.spells[0].id }).xp).toBe(start + 4)
  })

  it('never takes XP that was not given', () => {
    // Moved two days ahead, so it is already there when that day is tomorrow.
    let s = add(atLevel(10), 'A')
    s = run(s, { type: 'reschedule', itemId: items(s)[0].id, to: addDays(s.today, 2) }, { type: 'tick', now: at(1) })
    expect(s.xp).toBe(levelInfo(10).xp)
    s = run(s, { type: 'unprepare', date: tomorrow(s), itemId: items(s, tomorrow(s))[0].id })
    expect(s).toMatchObject({ xp: levelInfo(10).xp, level: 10 })
  })

  it('leaves a save from before it alone, even with tomorrow prepared', () => {
    let s = add(atLevel(10), 'A', false)
    s = run(s, { type: 'prepare', date: tomorrow(s), spellId: s.spells[0].id })
    const { ahead: _, ...day } = getDay(s, s.today)
    const old = { ...s, xp: levelInfo(10).xp, days: { ...s.days, [s.today]: day } }
    const loaded = hydrate(JSON.parse(JSON.stringify(old)), NOW)
    expect(loaded).toMatchObject({ xp: levelInfo(10).xp, level: 10 })
    const cleared = run(loaded, { type: 'unprepare', date: tomorrow(loaded), itemId: items(loaded, tomorrow(loaded))[0].id })
    expect(cleared).toMatchObject({ xp: levelInfo(10).xp, level: 10 })
  })
})

describe('moving a spell to a full day', () => {
  const full = () => {
    const s = add(fresh(), 'A', true, { due: '2026-03-05', cue: 'After dinner' })
    return add(s, 'B', tomorrow(s))
  }

  it('changes nothing until something makes way', () => {
    const s = full()
    expect(run(s, { type: 'reschedule', itemId: items(s)[0].id, to: tomorrow(s) })).toBe(s)
  })

  it('takes the place of the one chosen, and keeps its due date and time', () => {
    const s = full()
    const moved = run(s, { type: 'reschedule', itemId: items(s)[0].id, to: tomorrow(s), replace: items(s, tomorrow(s))[0].id })
    expect(items(moved)).toHaveLength(0)
    expect(items(moved, tomorrow(s))).toMatchObject([{ name: 'A', cue: 'After dinner' }])
    expect(moved.spells.map((x) => [x.name, x.due])).toEqual([['A', '2026-03-05'], ['B', null]])
    expect(moved.xp).toBe(s.xp)
  })
})

describe('what the screens point out', () => {
  it('names the day of a spell moved past tomorrow, and only that', () => {
    const s = add(fresh(), 'Read')
    const id = s.spells[0].id
    expect(preparedLater(s, id)).toBeNull()
    expect(preparedLater(run(s, { type: 'reschedule', itemId: items(s)[0].id, to: addDays(s.today, 1) }), id)).toBeNull()
    const moved = run(s, { type: 'reschedule', itemId: items(s)[0].id, to: addDays(s.today, 4) })
    expect(preparedLater(moved, id)).toBe(addDays(s.today, 4))
  })

  it('has nothing to swap once everything is cast', () => {
    const s = add(fresh(), 'Read')
    expect(canSwap(s, s.today)).toBe(true)
    expect(canSwap(cast(s), s.today)).toBe(false)
  })

  it('knows whether anything was ever cast, whatever the day', () => {
    const s = add(fresh(), 'Read')
    expect(hasCast(s)).toBe(false)
    expect(hasCast(run(cast(s), { type: 'tick', now: at(3) }))).toBe(true)
  })
})
