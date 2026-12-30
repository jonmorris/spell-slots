import { describe, expect, it } from 'vitest'
import { isWhole } from './backup'
import { addDays } from './date'
import { formatTime, linesOf, MOST_REMINDERS, reminderName, timesOf } from './reminders'
import { initialState, reducer, type Action } from './state'
import { hydrate } from './storage'
import type { GameState, Reminder } from './types'

const NOW = new Date(2027, 2, 1, 12).getTime()
const run = (s: GameState, ...actions: Action[]) => actions.reduce(reducer, s)
const start = () => ({ ...initialState(NOW), onboarded: true, level: 5 })
const today = start().today
const tomorrow = addDays(today, 1)
const set = (s: GameState, id: string, part: Partial<Reminder> = {}) =>
  run(s, { type: 'saveReminder', reminder: { ...s.reminders.find((r) => r.id === id)!, on: true, ...part } })
const prepare = (s: GameState, name: string, date = today) =>
  run(s, { type: 'addSpell', id: name, spell: { name } }, { type: 'prepare', date, spellId: name })
const cast = (s: GameState) => s.days[today].items.reduce((at, i) => run(at, { type: 'toggleItem', itemId: i.id }), s)
const says = (s: GameState, id: string, date = today) => linesOf(s)[id][date].title

describe('reminders', () => {
  it('start with a morning and an evening one, both off, so nothing is sent', () => {
    const s = start()
    expect(s.reminders.map((r) => [reminderName(r), r.on])).toEqual([['Morning', false], ['Evening', false]])
    expect([timesOf(s), linesOf(s)]).toEqual([[], {}])
  })

  it('are there on a save from before them, and in a backup', () => {
    const { reminders: _, ...old } = start()
    expect(hydrate(old, NOW).reminders).toEqual(start().reminders)
    const s = set(start(), 'morning', { text: 'Take the bins out' })
    expect(isWhole(hydrate(JSON.parse(JSON.stringify(s)), NOW))).toBe(true)
    expect(isWhole(set(s, 'morning', { time: '25:00' }))).toBe(false)
  })

  it('can be added up to a limit, changed and removed', () => {
    let s = start()
    for (let i = 0; i < 20; i++) s = run(s, { type: 'saveReminder', reminder: { ...s.reminders[0], id: `r${i}` } })
    expect(s.reminders).toHaveLength(MOST_REMINDERS)
    s = run(s, { type: 'removeReminder', id: 'morning' })
    expect(s.reminders.some((r) => r.id === 'morning')).toBe(false)
  })

  it('go by the time until the player writes something', () => {
    expect(['06:00', '12:30', '19:00'].map((time) => reminderName({ time, text: '' }))).toEqual(['Morning', 'Afternoon', 'Evening'])
    expect(reminderName({ time: '06:00', text: 'Stretch' })).toBe('Stretch')
    expect(formatTime('08:05')).toMatch(/8:05/)
  })
})

describe('what a reminder says', () => {
  it('follows the day in the morning', () => {
    const s = set(start(), 'morning')
    expect(says(s, 'morning')).toBe('Your spellbook is open')
    const planned = prepare(prepare(s, 'Walk'), 'Read')
    expect(says(planned, 'morning')).toBe('2 spells for today')
    expect(says(cast(planned), 'morning')).toBe('Done. Take a long rest.')
    expect(says(prepare(s, 'Walk', tomorrow), 'morning', tomorrow)).toBe('1 spell for today')
  })

  it('never names a spell unless asked to', () => {
    const s = prepare(set(start(), 'morning'), 'Call the clinic')
    expect(JSON.stringify(linesOf(s))).not.toContain('clinic')
    expect(linesOf(set(s, 'morning', { names: true })).morning[today].body).toBe('Call the clinic')
  })

  it('looks ahead in the evening', () => {
    const s = set(start(), 'evening')
    expect(says(s, 'evening')).toBe('Tomorrow is wide open')
    expect(says(prepare(s, 'Walk'), 'evening')).toBe('How did today go?')
    expect(says(prepare(prepare(s, 'Walk'), 'Read', tomorrow), 'evening')).toBe('Tomorrow is ready')
    expect(says(cast(prepare(s, 'Walk')), 'evening')).toBe('Done. Take a long rest.')
  })

  it('uses the player’s own words as they are', () => {
    const s = set(start(), 'evening', { text: 'Water the plants' })
    expect(linesOf(s).evening.later).toEqual({ title: 'Water the plants', body: '' })
  })
})

describe('what the server is told', () => {
  it('is only when, never what', () => {
    const s = prepare(set(start(), 'morning', { text: 'Take my medicine', names: true }), 'Call the clinic')
    expect(timesOf(s)).toEqual([{ id: 'morning', time: '08:00', days: [0, 1, 2, 3, 4, 5, 6], skip: [] }])
  })

  it('keeps a rest day quiet, but not a reminder in the player’s own words', () => {
    const s = run(set(set(start(), 'morning'), 'evening', { text: 'Take my medicine' }), { type: 'setRest', date: tomorrow, on: true })
    expect(timesOf(s).map((t) => t.skip)).toEqual([[tomorrow], []])
  })
})
