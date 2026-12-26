import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays } from './date'
import { getDay, initialState, ownCantrips, reducer, type Action } from './state'
import { changedElsewhere, load, save, STORAGE_KEY, UNREADABLE_KEY } from './storage'
import type { GameState } from './types'

/* Things that must never lose what the player has. */

const NOW = new Date(2026, 2, 1, 12).getTime()
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const fresh = (over: Partial<GameState> = {}): GameState => ({ ...initialState(NOW), onboarded: true, ...over })

describe('learning a cantrip in place of another', () => {
  /** Level 7 with 4 cantrips on, one of them learned from a spell, and another spell ready to learn. */
  const full = (doneToday = false) => {
    let s = fresh({ level: 7, xp: 1100, abilities: { mastery: 'on' } })
    s = run(s, { type: 'addSpell', id: 'a', spell: { name: 'Stretch' } }, { type: 'addSpell', id: 'b', spell: { name: 'Tidy' }, prepare: s.today })
    s = { ...s, spells: s.spells.map((x) => ({ ...x, eligibleOn: s.today })) }
    s = run(s, { type: 'learnCantrip', spellId: 'a', minimum: 'One stretch' })
    s = run(s, { type: 'enroll', cantripId: 'water' }, { type: 'enroll', cantripId: 'bed' }, { type: 'enroll', cantripId: 'floss' })
    return doneToday ? run(s, { type: 'toggleCantrip', cantripId: 'a' }) : s
  }

  it('keeps the one swapped out as a cantrip that is off', () => {
    const s = run(full(), { type: 'learnCantrip', spellId: 'b', minimum: 'One thing', replace: 'a' })
    expect(ownCantrips(s).map((c) => [c.id, c.on])).toEqual(expect.arrayContaining([['a', false], ['b', true]]))
  })

  it('leaves today\'s spell in place when the cantrip can only start tomorrow', () => {
    const s = run(full(true), { type: 'learnCantrip', spellId: 'b', minimum: 'One thing', replace: 'a' })
    const today = getDay(s, s.today)
    expect(today.cantrips.some((c) => c.cantripId === 'b')).toBe(false)
    expect(today.items.map((i) => i.spellId)).toEqual(['b'])
  })
})

describe('turning a prepared spell into a ward', () => {
  it('clears what only suits something you do', () => {
    let s = fresh({ level: 8, xp: 1650, abilities: { ladders: 'on' } })
    s = run(s, { type: 'addSpell', id: 'a', spell: { name: 'Phone', tiers: ['10 min', '20 min'], cue: 'After dinner', checklist: ['Charger'] }, prepare: s.today })
    s = run(s, { type: 'updateSpell', id: 'a', patch: { ward: true, checklist: [], cue: '', tiers: null } })
    expect(getDay(s, s.today).items[0]).toMatchObject({ ward: true, cue: '', target: null, tier: null })
    expect(getDay(s, s.today).items[0].checklist).toBeUndefined()
  })
})

describe('the save on this device', () => {
  let stored: Map<string, string>
  beforeEach(() => {
    stored = new Map()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => stored.get(k) ?? null,
      setItem: (k: string, v: string) => void stored.set(k, v),
      removeItem: (k: string) => void stored.delete(k),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('is kept aside when it cannot be read, instead of being replaced', () => {
    const broken = '{"version":2,"today":"2026-03-01","days":{},"spells":[null]}'
    for (const raw of ['{"version":2,', broken, '{"spells":"none"}']) {
      stored.clear()
      stored.set(STORAGE_KEY, raw)
      save(load(NOW))
      expect(stored.get(UNREADABLE_KEY)).toBe(raw)
    }
  })

  it('keeps the first unreadable one, and nothing when all is well', () => {
    save(load(NOW))
    save(load(NOW))
    expect(stored.has(UNREADABLE_KEY)).toBe(false)
    stored.set(UNREADABLE_KEY, 'first')
    stored.set(STORAGE_KEY, 'second')
    load(NOW)
    expect(stored.get(UNREADABLE_KEY)).toBe('first')
  })

  it('is taken from another tab when that one changed it', () => {
    stored.set(STORAGE_KEY, JSON.stringify(fresh()))
    const s = load(NOW)
    save(s)
    expect(changedElsewhere(NOW)).toBeNull()
    const other = run(s, { type: 'addSpell', spell: { name: 'From the other tab' }, prepare: addDays(s.today, 1) })
    stored.set(STORAGE_KEY, JSON.stringify(other))
    expect(changedElsewhere(NOW)).toEqual(other)
    // Asked once: what was handed over is now the known one.
    expect(changedElsewhere(NOW)).toBeNull()
  })

  it('stays as it is when the other tab left nothing usable', () => {
    save(fresh())
    stored.set(STORAGE_KEY, 'nonsense')
    expect(changedElsewhere(NOW)).toBeNull()
    stored.delete(STORAGE_KEY)
    expect(changedElsewhere(NOW)).toBeNull()
  })
})
