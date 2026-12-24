import { describe, expect, it } from 'vitest'
import {
  CLASSES,
  CUSTOM_THEMES,
  HABITS,
  STARTER_ABILITY_SLOTS,
  habitsFor,
  isLocked,
  rollBuild,
  starterSpell,
} from './creation'
import { initialState, openSlotsTotal, reducer, type Action } from './state'
import { hydrate } from './storage'

const NOW = new Date(2026, 5, 15, 12).getTime()

const create = (spells = HABITS.map(starterSpell), name = '  Crouton  '): Action => ({
  type: 'createCharacter',
  character: { name, classId: 'druid' },
  spells,
  dayStartHour: 2,
  now: NOW,
})

describe('character creation', () => {
  it('starts new games in setup and leaves older saves alone', () => {
    const fresh = initialState(NOW)
    expect(fresh.needsSetup).toBe(true)
    const { needsSetup: _n, character: _c, ...old } = fresh
    expect(hydrate(old, NOW)).toMatchObject({ needsSetup: false, character: null })
  })

  it('swaps the sample spells for rituals, within the level 1 limit', () => {
    const state = reducer(initialState(NOW), create())
    expect(state.character).toEqual({ name: 'Crouton', classId: 'druid' })
    expect(state.needsSetup).toBe(false)
    expect(state.spells.every((s) => s.ritual)).toBe(true)
    expect(state.spells.filter((s) => s.tier === 1)).toHaveLength(STARTER_ABILITY_SLOTS)
    expect(openSlotsTotal(state.today)).toBe(0)
    expect(state.settings.dayStartHour).toBe(2)
  })

  it('keeps everything for a player with progress', () => {
    const played = { ...initialState(NOW), xpBanked: 500 }
    const state = reducer(played, create())
    expect(state.xpBanked).toBe(500)
    expect(state.spells.slice(0, played.spells.length)).toEqual(played.spells)
    expect(state.today.prepared.slice(0, played.today.prepared.length)).toEqual(played.today.prepared)
  })

  it('does nothing without a name or outside setup', () => {
    const fresh = initialState(NOW)
    expect(reducer(fresh, create([], '  '))).toBe(fresh)
    const skipped = reducer(fresh, { type: 'skipSetup' })
    expect(reducer(skipped, create())).toBe(skipped)
  })

  it('survives a save and load', () => {
    const state = reducer(initialState(NOW), create())
    expect(hydrate(JSON.parse(JSON.stringify(state)), NOW).character).toEqual(state.character)
  })

  it('keeps Warrior, Mage and Ranger free and locks the rest', () => {
    const free = CLASSES.filter((c) => !isLocked(c.id, false)).map((c) => c.id)
    expect(free).toEqual(['warrior', 'mage', 'ranger'])
    expect(isLocked('custom', false)).toBe(true)
    expect(isLocked('custom', true)).toBe(false)
  })

  it('never rolls a locked class', () => {
    for (let i = 0; i < 20; i++) expect(isLocked(rollBuild(() => i / 20).classId, false)).toBe(false)
  })

  it('restores a custom class, keeping only known colours', () => {
    const custom = { title: 'Sorcerer', icon: '🦝', theme: { brand: 'url(x)', brand2: 'red' } }
    const state = { ...initialState(NOW), character: { name: 'A', classId: 'custom', custom } }
    expect(hydrate(state, NOW).character?.custom).toEqual({ ...custom, theme: CUSTOM_THEMES[0] })
  })

  it('rolls a complete build for every class', () => {
    CLASSES.forEach((c, i) => {
      const build = rollBuild(() => i / CLASSES.length, true)
      expect(build.classId).toBe(c.id)
      expect(build.name).not.toBe('')
      expect(build.abilities).toHaveLength(STARTER_ABILITY_SLOTS)
      expect(habitsFor(c.id, 1)[0].favoured).toContain(c.id)
    })
  })
})

describe('spell books', () => {
  it('adds a book once, without preparing or duplicating anything', () => {
    const start = initialState(NOW)
    const state = reducer(start, { type: 'addBook', bookId: 'cleaning' })
    expect(state.spells.length).toBe(start.spells.length + 5)
    expect(state.today).toBe(start.today)
    expect(reducer(state, { type: 'addBook', bookId: 'cleaning' })).toBe(state)
  })

  it('skips a habit already there under another name', () => {
    const made = reducer(initialState(NOW), create([{ name: 'Mine', notes: 'Stretch for two minutes', tier: 0 }]))
    const state = reducer(made, { type: 'addBook', bookId: 'fitness' })
    expect(state.spells.filter((s) => s.notes === 'Stretch for two minutes')).toHaveLength(1)
  })
})
