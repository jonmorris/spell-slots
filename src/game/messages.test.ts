import { describe, expect, it } from 'vitest'
import { isWhole } from './backup'
import { messageList, NEWS, unreadNews } from './messages'
import { initialState, reducer, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const noon = (day: number) => new Date(2027, 2, 1 + day, 12).getTime()
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const nextDay = (n: number): Action => ({ type: 'tick', now: noon(n) })
const plan = (s: GameState, id: string): Action[] => [{ type: 'addSpell', id, spell: { name: id } }, { type: 'prepare', date: s.today, spellId: id }]

/** Someone just out of setup, with a spell in their one slot. */
const start = () => {
  const s = initialState(noon(0))
  return run(s, ...plan(s, 'walk'), { type: 'finishSetup' })
}
const has = (s: GameState, id: string) => messageList(s).find((m) => m.id === id)

describe('the Messages page', () => {
  it('keeps levels and closed milestones, newest first', () => {
    let s = run(start(), nextDay(1), { type: 'debugLevelUp' }, { type: 'claimLevel' }, nextDay(2), { type: 'closeMilestone', milestone: { kind: 'spells', at: 10 } })
    expect(messageList(s).map((m) => m.id)).toEqual(['spells-10', 'level-2'])
    expect(has(s, 'level-2')?.lines[0]).toContain('2 slots a day')
    expect(has(s, 'spells-10')?.title).toBe('Your 10th spell')
    expect(isWhole(s)).toBe(true)
  })

  it('tells only people who were already here what is new, until they look', () => {
    expect(unreadNews(start())).toEqual([])
    const old = { ...start(), enrolledOn: '2026-01-01' }
    expect(unreadNews(old)).toEqual(NEWS.map((n) => n.id))
    const read = run(old, { type: 'readNews' })
    expect([unreadNews(read), messageList(read).filter((m) => m.id === NEWS[0].id).length]).toEqual([[], 1])
  })

  it('leaves out a message it doesn’t know, from another version', () => {
    const s = { ...start(), messages: [{ id: 'ropes', on: '2027-03-01', closed: false }, { id: 'own-quest', on: '2027-03-01', closed: true }, { id: 'spells-', on: '2027-03-01', closed: true }, { id: 'later', on: '2027-03-01', closed: true }] }
    expect(messageList(s)).toEqual([])
  })

  it('starts empty for a save from before it', () => {
    const { messages: _, ...old } = start()
    const s = hydrate(JSON.parse(JSON.stringify(old)), noon(0))
    expect([s.messages, s.settings.foldCantrips]).toEqual([[], false])
  })
})
