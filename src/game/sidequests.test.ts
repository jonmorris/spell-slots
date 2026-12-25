import { describe, expect, it } from 'vitest'
import { addDays } from './date'
import { currentSideQuest, SIDE_QUESTS, suggestedSideQuest } from './sidequests'
import { getDay, initialState, reducer, totals, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const NOW = new Date(2026, 2, 1, 12).getTime()
const NEXT = new Date(2026, 2, 2, 12).getTime()
const TODAY = '2026-03-01'
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const take = (name: string): Action => ({ type: 'takeSideQuest', name })
const toggle: Action = { type: 'toggleSideQuest' }

describe('side quests', () => {
  it('suggests something different each day, before and after the first date too', () => {
    const week = Array.from({ length: SIDE_QUESTS.length }, (_, i) => suggestedSideQuest(addDays('2025-12-25', i)))
    expect(new Set(week).size).toBe(SIDE_QUESTS.length)
  })

  it('leaves no trace of a suggestion that was ignored', () => {
    const s = run(initialState(NOW), { type: 'tick', now: NEXT })
    expect(s.sideQuest).toBeNull()
    expect(getDay(s, TODAY).extras).toEqual([])
    expect(s.xp).toBe(0)
  })

  it('takes one at a time, uses no slot and ignores an empty name', () => {
    const s = run(initialState(NOW), take('  '), take(' Return the package '), take('Another'))
    expect(s.sideQuest?.name).toBe('Return the package')
    expect(getDay(s, TODAY).items).toEqual([])
  })

  it('pays 2 XP, records it, and undoing takes both back', () => {
    const done = run(initialState(NOW), take('Return the package'), toggle)
    expect(done.xp).toBe(2)
    expect(totals(done).extras).toBe(1)
    const undone = run(done, toggle)
    expect(undone.xp).toBe(0)
    expect(totals(undone).extras).toBe(0)
    expect(currentSideQuest(undone)?.name).toBe('Return the package')
  })

  it('allows no second one the same day, then makes way the next', () => {
    const done = run(initialState(NOW), take('One'), toggle, { type: 'dropSideQuest' }, take('Two'))
    expect(done.sideQuest?.name).toBe('One')
    const next = run(done, { type: 'tick', now: NEXT })
    expect(currentSideQuest(next)).toBeNull()
    expect(next.xp).toBe(2)
    expect(getDay(next, TODAY).extras.map((x) => x.name)).toEqual(['One'])
    expect(run(next, toggle)).toEqual(next)
    expect(run(next, take('Two'), toggle).xp).toBe(4)
  })

  it('keeps an unfinished one until it is done or removed', () => {
    const next = run(initialState(NOW), take('One'), { type: 'tick', now: NEXT })
    expect(currentSideQuest(next)?.name).toBe('One')
    expect(run(next, { type: 'dropSideQuest' }).sideQuest).toBeNull()
  })

  it('opens a save from before side quests unchanged', () => {
    const { sideQuest: _, ...old } = { ...initialState(NOW), xp: 35, level: 2, seenLevel: 2, onboarded: true }
    const s = hydrate(JSON.parse(JSON.stringify(old)), NOW)
    expect(s).toEqual({ ...old, sideQuest: null })
  })
})
