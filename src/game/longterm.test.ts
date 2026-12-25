import { describe, expect, it } from 'vitest'
import { ABILITIES } from './abilities'
import { levelInfo } from './config'
import { addDays } from './date'
import { challengeProgress, collectionMastery, goalProgress, milestoneProgress, nextSteps } from './longterm'
import { emptyDay, freeSlots, getDay, initialState, makeSpell, planLimit, reducer, suggestions, type Action } from './state'
import { hydrate } from './storage'
import type { AbilityId, Campaign, GameState, Spell } from './types'

const NOW = new Date(2026, 5, 1, 12).getTime()
const TODAY = '2026-06-01'
const DAY = 24 * 60 * 60 * 1000
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const tomorrow: Action = { type: 'tick', now: NOW + DAY }

/** A save at the top level with some abilities on and these spells in it. */
function game(on: AbilityId[], ...spells: (Partial<Spell> & { id: string })[]): GameState {
  const base = { ...initialState(NOW), level: 20, xp: levelInfo(20).xp }
  return run(
    { ...base, spells: spells.map((s) => makeSpell({ name: s.id, createdAt: 0, ...s })) },
    ...on.map((id): Action => ({ type: 'setAbility', id, on: true })),
  )
}
const spellOf = (s: GameState, id: string) => s.spells.find((x) => x.id === id)!
const prepare = (s: GameState, id: string, date = s.today) => run(s, { type: 'prepare', date, spellId: id })
const toggle = (s: GameState, id: string, amount?: number) =>
  run(s, { type: 'toggleItem', itemId: getDay(s, s.today).items.find((i) => i.spellId === id)!.id, amount })
const cast = (s: GameState, id: string, amount?: number) => toggle(prepare(s, id), id, amount)

/** Marks a spell as already cast on some past days. */
function castBefore(state: GameState, id: string, agos: number[]): GameState {
  const days = { ...state.days }
  for (const ago of agos) {
    const date = addDays(TODAY, -ago)
    const day = days[date] ?? emptyDay(date)
    const item = { id: `${id}-${ago}`, spellId: id, name: id, cue: '', target: null, tier: null, done: true, doneAt: null }
    days[date] = { ...day, items: [...day.items, item], routines: [...day.routines, { spellId: id, name: id, done: true, doneAt: null }] }
  }
  return { ...state, days }
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

describe('levels 11 to 20', () => {
  it('unlocks each ability at its own level and not before', () => {
    const later = ABILITIES.filter((a) => a.level > 10)
    expect(later.map((a) => a.level)).toEqual([11, 12, 13, 14, 16, 17, 18, 19, 20])
    for (const a of later) {
      const below = { ...initialState(NOW), level: a.level - 1, xp: levelInfo(a.level - 1).xp }
      expect(run(below, { type: 'setAbility', id: a.id, on: true }).abilities).toEqual(below.abilities)
    }
  })

  it('keeps everything when an ability is turned off', () => {
    const s = run(game(['week'], { id: 'a' }), { type: 'pencil', date: addDays(TODAY, 1), spellId: 'a', on: true })
    const off = run(s, { type: 'setAbility', id: 'week', on: false })
    expect(off.tentative).toEqual(s.tentative)
  })

  it('loads a save from before any of this', () => {
    const old = JSON.parse(JSON.stringify(game([], { id: 'a' })))
    for (const key of ['interest', 'tentative', 'combinations', 'books', 'challenges', 'campaigns', 'accomplishments', 'signature'])
      delete old[key]
    delete old.spells[0].goal
    const s = run(hydrate(old, NOW), { type: 'tick', now: NOW })
    expect(s.spells[0].goal).toBeNull()
    expect(s.accomplishments).toEqual([])
  })
})

describe('multi-day spells', () => {
  const goal = { total: 320, start: 185, unit: 'pages', session: 20, finishedOn: null }
  const book = () => game(['goals'], { id: 'book', goal })

  it('records a session for one slot and the usual XP', () => {
    const s = cast(book(), 'book', 20)
    expect(goalProgress(s, spellOf(s, 'book'))).toBe(205)
    expect(freeSlots(s, TODAY)).toBe(planLimit(s) - 1)
    const plain = cast(game(['goals'], { id: 'book' }), 'book')
    expect(s.xp).toBe(plain.xp)
    expect(goalProgress(toggle(s, 'book'), spellOf(s, 'book'))).toBe(185)
  })

  it('takes a shorter session without changing the usual one', () => {
    const s = cast(book(), 'book', 7)
    expect(goalProgress(s, spellOf(s, 'book'))).toBe(192)
    expect(spellOf(s, 'book').goal?.session).toBe(20)
  })

  it('finishes only when told to, once, and only when reached', () => {
    const finish: Action = { type: 'finishGoal', spellId: 'book' }
    expect(run(cast(book(), 'book', 20), finish).accomplishments).toEqual([])
    const reached = cast(book(), 'book', 135)
    expect(spellOf(reached, 'book').goal?.finishedOn).toBeNull()
    const done = run(reached, finish, finish)
    expect(done.accomplishments.map((a) => a.name)).toEqual(['book'])
    // Undoing the cast the same day takes it back.
    expect(toggle(done, 'book').accomplishments).toEqual([])
    expect(done.xp - toggle(done, 'book').xp).toBe(30)
    expect(run(done, tomorrow).accomplishments).toHaveLength(1)
  })
})

describe('planning the week', () => {
  const next = addDays(TODAY, 1)
  it('holds no slot until the day is prepared, then leaves the plan', () => {
    const s = run(game(['week'], { id: 'a' }), { type: 'pencil', date: next, spellId: 'a', on: true })
    expect(getDay(s, next).items).toEqual([])
    expect(freeSlots(s, next)).toBe(planLimit(s))
    expect(suggestions(s, next).tentative.map((x) => x.id)).toEqual(['a'])
    expect(suggestions(prepare(s, 'a', next), next).tentative).toEqual([])
  })

  it('lets go of days that have passed', () => {
    const s = run(game(['week'], { id: 'a' }), { type: 'pencil', date: TODAY, spellId: 'a', on: true }, tomorrow)
    expect(s.tentative[TODAY]).toBeUndefined()
  })
})

describe('combinations', () => {
  it('prepares in order and never past the free slots', () => {
    const ids = range(12).map((n) => `s${n}`)
    const s = game(['combinations'], ...ids.map((id) => ({ id })))
    const all = run(s, { type: 'prepareAll', date: TODAY, spellIds: ids })
    expect(getDay(all, TODAY).items.map((i) => i.spellId)).toEqual(ids.slice(0, planLimit(s)))
    expect(freeSlots(all, TODAY)).toBe(0)
  })
})

describe('challenges', () => {
  it('counts from the day it starts, and lasts once finished', () => {
    const before = castBefore(game(['challenges'], { id: 'a' }), 'a', range(60))
    const s = run(before, { type: 'startChallenge', challengeId: 'fifty-castings', spellId: 'a' })
    expect(challengeProgress(s, s.challenges[0])).toBe(0)

    const started = { ...s, challenges: [{ ...s.challenges[0], startedOn: addDays(TODAY, -49) }] }
    const done = cast(started, 'a')
    expect(done.challenges[0].doneOn).toBe(TODAY)
    expect(done.accomplishments).toHaveLength(1)
    expect(toggle(done, 'a').accomplishments).toEqual([])
    expect(done.xp - toggle(done, 'a').xp).toBe(30)
    const kept = run(done, tomorrow, { type: 'leaveChallenge', id: done.challenges[0].id })
    expect(kept.challenges).toHaveLength(1)
  })

  it('offers a themed one only for the chosen interest, and switching keeps it going', () => {
    const start: Action = { type: 'startChallenge', challengeId: 'ten-fitness' }
    const s = run(game(['interest'], { id: 'a' }), { type: 'setInterest', interest: 'knowledge' }, start)
    expect(s.challenges).toEqual([])
    const on = run(s, { type: 'setInterest', interest: 'fitness' }, start, { type: 'setInterest', interest: 'creativity' })
    expect(on.challenges).toHaveLength(1)
  })
})

describe('campaigns', () => {
  const campaign = (): Campaign => ({
    id: 'c',
    name: 'Review site',
    startedOn: TODAY,
    doneOn: null,
    milestones: [
      { id: 'm1', name: 'Method', needed: 1, spellIds: ['method'], doneOn: null, byHand: false },
      { id: 'm2', name: 'First reviews', needed: 2, spellIds: ['draft', 'second'], doneOn: null, byHand: false },
    ],
  })
  const once = { recurrence: { kind: 'none' as const } }
  const site = () =>
    run(game(['campaigns'], { id: 'method', ...once }, { id: 'draft', ...once }, { id: 'second', ...once }), {
      type: 'saveCampaign',
      campaign: campaign(),
    })

  it('suggests only the next step, and puts nothing on Today itself', () => {
    const s = site()
    expect(nextSteps(s)).toEqual(['method'])
    expect(getDay(s, TODAY).items).toEqual([])
    const after = cast(s, 'method')
    expect(after.campaigns[0].milestones[0].doneOn).toBe(TODAY)
    expect(nextSteps(after)).toEqual(['draft'])
    expect(milestoneProgress(cast(after, 'draft'), after.campaigns[0], after.campaigns[0].milestones[1])).toBe(1)
  })

  it('is one accomplishment when every milestone is done', () => {
    const s = cast(cast(cast(site(), 'method'), 'draft'), 'second')
    expect(s.campaigns[0].doneOn).toBe(TODAY)
    expect(s.accomplishments.map((a) => a.name)).toEqual(['Review site'])
    const undone = toggle(s, 'second')
    expect(undone.accomplishments).toEqual([])
    expect(run(s, tomorrow).accomplishments).toHaveLength(1)
  })
})

describe('mastery', () => {
  const mastered = (on: AbilityId[]) => {
    const ids = ['a', 'b', 'c']
    const s = game(['mastery', ...on], ...ids.map((id) => ({ id, recurrence: { kind: 'daily' as const } })), { id: 'new' })
    return { ...ids.reduce((state, id) => castBefore(state, id, range(40)), s), enrolledOn: addDays(TODAY, -40) }
  }

  it('is needed for a signature spell', () => {
    const s = run(mastered(['signature']), { type: 'tick', now: NOW })
    expect(run(s, { type: 'setSignature', signature: { spellId: 'new', art: 0 } }).signature).toBeNull()
    expect(run(s, { type: 'setSignature', signature: { spellId: 'a', art: 2 } }).signature?.spellId).toBe('a')
  })

  it('across a book is recognised once', () => {
    const members = ['a', 'b', 'c'].map((id) => ({ kind: 'spell' as const, id }))
    const save: Action = { type: 'saveCollection', list: 'books', collection: { id: 'mine', name: 'Mine', members } }
    const s = run(mastered(['books', 'campaigns']), { type: 'tick', now: NOW }, save, tomorrow, { type: 'tick', now: NOW + 2 * DAY })
    expect(collectionMastery(s, s.books[0])).toEqual({ mastered: 3, total: 3 })
    expect(s.accomplishments.filter((a) => a.kind === 'book').map((a) => a.name)).toEqual(['Mastered Mine'])
  })

  it('is not granted by putting something in a book', () => {
    const save: Action = {
      type: 'saveCollection', list: 'books',
      collection: { id: 'mine', name: 'Mine', members: [{ kind: 'spell', id: 'new' }] },
    }
    const s = run(mastered(['books']), save)
    expect(spellOf(s, 'new').learned).toBeNull()
    expect(run(s, { type: 'learnCantrip', spellId: 'new', minimum: 'One' }).cantrips).toEqual(s.cantrips)
  })
})
