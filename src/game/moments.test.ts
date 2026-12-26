import { describe, expect, it } from 'vitest'
import { momentOf } from './moments'
import { getDay, initialState, reducer, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const NOW = new Date(2026, 2, 1, 12).getTime()
const NEXT = new Date(2026, 2, 2, 12).getTime()

/** The state after an action, and the moment it made. */
const act = (state: GameState, action: Action) => {
  const after = reducer(state, action)
  return { after, moment: momentOf(state, action, after) }
}

/** Two spells prepared for today, the second a ward. */
function twoPrepared(): GameState {
  let s: GameState = { ...initialState(NOW), level: 2, seenLevel: 2, xp: 30 }
  for (const [name, ward] of [['Walk', false], ['No sugar', true]] as const) {
    s = reducer(s, { type: 'addSpell', spell: { name, ward } })
    s = reducer(s, { type: 'prepare', date: s.today, spellId: s.spells.find((x) => x.name === name)!.id })
  }
  return s
}
const idAt = (s: GameState, n: number) => getDay(s, s.today).items[n].id

describe('moments', () => {
  it('marks a cast, then the last one of the day, and never an undo', () => {
    const s = twoPrepared()
    const first = act(s, { type: 'toggleItem', itemId: idAt(s, 0) })
    expect(first.moment).toBe('cast')
    const last = act(first.after, { type: 'toggleItem', itemId: idAt(s, 1) })
    expect(last.moment).toBe('dayDone')
    expect(act(last.after, { type: 'toggleItem', itemId: idAt(s, 1) }).moment).toBeNull()
  })

  it('tells a ward held today from a spell', () => {
    const s = twoPrepared()
    expect(act(s, { type: 'toggleItem', itemId: idAt(s, 1) }).moment).toBe('ward')
  })

  it('marks a ward held the morning after, but not taking it back or closing it', () => {
    const s = twoPrepared()
    const itemId = idAt(s, 1)
    const morning = act(s, { type: 'tick', now: NEXT })
    expect(morning.moment).toBeNull()
    const held = act(morning.after, { type: 'holdLate', itemId })
    expect(held.moment).toBe('ward')
    expect(act(held.after, { type: 'holdLate', itemId }).moment).toBeNull()
    expect(act(morning.after, { type: 'closeWard', itemId }).moment).toBeNull()
  })

  it('marks each cast of a cantrip that counts, up to its limit', () => {
    let s = reducer(initialState(NOW), { type: 'enroll', cantripId: 'water' })
    const { cantripId } = getDay(s, s.today).cantrips[0]
    s = reducer(s, { type: 'setCastLimit', cantripId, limit: 2 })
    const moments = [1, 2, 3].map(() => {
      const { after, moment } = act(s, { type: 'toggleCantrip', cantripId })
      s = after
      return moment
    })
    expect(moments).toEqual(['cantrip', 'cantrip', null])
    expect(act(s, { type: 'uncastCantrip', cantripId }).moment).toBeNull()
  })

  it('marks a finished side quest, but not taking one on or undoing it', () => {
    const taken = act(initialState(NOW), { type: 'takeSideQuest', name: 'Return the package' })
    expect(taken.moment).toBeNull()
    const finished = act(taken.after, { type: 'toggleSideQuest' })
    expect(finished.moment).toBe('cast')
    expect(act(finished.after, { type: 'toggleSideQuest' }).moment).toBeNull()
  })

  it('marks a level when it is claimed, not when it is reached', () => {
    const reached = act(initialState(NOW), { type: 'debugLevelUp' })
    expect(reached.moment).toBeNull()
    const claimed = act(reached.after, { type: 'claimLevel' })
    expect(claimed.moment).toBe('levelUp')
    expect(act(claimed.after, { type: 'claimLevel' }).moment).toBeNull()
  })

  it('is on for saves from before the setting, and stays off once turned off', () => {
    const { vibrate: _, ...settings } = initialState(NOW).settings
    expect(hydrate({ ...initialState(NOW), settings } as GameState, NOW).settings.vibrate).toBe(true)
    const off = reducer(initialState(NOW), { type: 'setVibrate', value: false })
    expect(hydrate(off, NOW).settings.vibrate).toBe(false)
  })

  it('keeps sounds off until they are turned on, for older saves too', () => {
    const { sound: _, ...settings } = initialState(NOW).settings
    expect(hydrate({ ...initialState(NOW), settings } as GameState, NOW).settings.sound).toBe(false)
    const on = reducer(initialState(NOW), { type: 'setSound', value: true })
    expect(hydrate(on, NOW).settings.sound).toBe(true)
  })

  it('has spells held until that is turned off, for older saves too', () => {
    const { holdToCast: _, ...settings } = initialState(NOW).settings
    expect(hydrate({ ...initialState(NOW), settings } as GameState, NOW).settings.holdToCast).toBe(true)
    const off = reducer(initialState(NOW), { type: 'setHoldToCast', value: false })
    expect(hydrate(off, NOW).settings.holdToCast).toBe(false)
  })
})
