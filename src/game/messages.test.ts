import { describe, expect, it } from 'vitest'
import { isWhole } from './backup'
import { addDays } from './date'
import { INTRO_ID } from './intro'
import { messageList, NEWS, offersIntro, ROPES, tipToday, unreadNews } from './messages'
import { initialState, reducer, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const noon = (day: number) => new Date(2027, 2, 1 + day, 12).getTime()
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const focus: Action = { type: 'noteTip' }
const nextDay = (n: number): Action => ({ type: 'tick', now: noon(n) })
const plan = (s: GameState, id: string): Action[] => [{ type: 'addSpell', id, spell: { name: id } }, { type: 'prepare', date: s.today, spellId: id }]

/** Someone just out of setup, with a spell in their one slot. */
const start = () => {
  const s = initialState(noon(0))
  return run(s, ...plan(s, 'walk'), { type: 'finishSetup' })
}
const declined = () => run(start(), { type: 'closeMessage', id: ROPES })
/** With one of two slots filled. */
const roomy = (s = declined()) => ({ ...s, level: 2, xp: 40, seenLevel: 2 })
const finishIntro = (s: GameState): GameState => {
  const taken = run(s, { type: 'debugIntro' }, { type: 'acceptIntro' })
  return { ...taken, quests: taken.quests.map((q) => ({ ...q, doneOn: s.today, groups: q.groups.map((g) => ({ ...g, tasks: g.tasks.map((t) => ({ ...t, doneOn: s.today })) })) })) }
}
const has = (s: GameState, id: string) => messageList(s).find((m) => m.id === id)

describe('the first quest’s offer', () => {
  it('waits until it is answered, and a no can be taken back in Messages', () => {
    expect(offersIntro(run(start(), nextDay(3)))).toBe(true)
    const s = declined()
    expect([offersIntro(s), s.quests, has(s, ROPES)?.does?.id]).toEqual([false, [], ROPES])
    const taken = run(s, { type: 'acceptIntro' })
    expect([taken.quests[0].id, has(taken, ROPES)?.does]).toEqual([INTRO_ID, undefined])
  })
})

describe('tips', () => {
  it('mention campaigns only with a second slot free', () => {
    expect(tipToday(run(declined(), focus))).toBeNull()
    expect(tipToday(run(roomy(), focus))).toBe('campaigns')
    const s = roomy()
    expect(tipToday(run(s, ...plan(s, 'read'), focus))).toBeNull()
    expect(tipToday(run(roomy(start()), focus))).toBeNull()
  })

  it('mention quests of your own once the first is finished, unless there was one', () => {
    const s = finishIntro(declined())
    expect(tipToday(run(s, focus))).toBe('own-quest')
    const quest: Action = { type: 'saveQuest', quest: { id: 'q', name: 'Trip', groups: [{ id: 'g', name: '', tasks: [{ id: 't', name: 'Pack' }] }] } }
    expect(tipToday(run(s, quest, focus))).toBeNull()
    expect(tipToday(run(s, quest, { type: 'toggleTask', questId: 'q', taskId: 't' }, { type: 'deleteQuest', questId: 'q' }, focus))).toBeNull()
  })

  it('come one a day, each once, and go by themselves', () => {
    let s = run(finishIntro(roomy()), focus)
    expect(tipToday(s)).toBe('own-quest')
    s = run(s, { type: 'closeMessage', id: 'own-quest' }, focus)
    expect(tipToday(s)).toBeNull()
    s = run(s, nextDay(1), { type: 'prepare', date: addDays(s.today, 1), spellId: 'walk' }, focus)
    expect(tipToday(s)).toBe('campaigns')
    s = run(s, nextDay(2), { type: 'prepare', date: addDays(s.today, 1), spellId: 'walk' }, focus)
    expect(tipToday(s)).toBeNull()
    expect(has(s, 'campaigns')?.does?.id).toBe('campaigns')
  })

  it('go once what they are about is used, and wait out a rest day', () => {
    const s = run(finishIntro(declined()), focus)
    const quest: Action = { type: 'saveQuest', quest: { id: 'q', name: 'Trip', groups: [{ id: 'g', name: '', tasks: [{ id: 't', name: 'Pack' }] }] } }
    expect(tipToday(run(s, quest))).toBeNull()
    const resting = finishIntro(declined())
    const day = resting.days[resting.today]
    expect(has(run({ ...resting, days: { ...resting.days, [resting.today]: { ...day, rest: { items: [] } } } } as unknown as GameState, focus), 'own-quest')).toBeUndefined()
  })

  it('never show as a page is open, only once Focus is opened', () => {
    expect(tipToday(roomy())).toBeNull()
  })
})

describe('the Messages page', () => {
  it('keeps levels and closed milestones, newest first', () => {
    let s = run(declined(), nextDay(1), { type: 'debugLevelUp' }, { type: 'claimLevel' }, nextDay(2), { type: 'closeMilestone', milestone: { kind: 'spells', at: 10 } })
    expect(messageList(s).map((m) => m.id)).toEqual(['spells-10', 'level-2', ROPES])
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

  it('leaves out a message it doesn’t know, from a newer version', () => {
    const s = { ...declined(), messages: [{ id: 'spells-', on: '2027-03-01', closed: true }, { id: 'later', on: '2027-03-01', closed: true }] }
    expect(messageList(s)).toEqual([])
  })

  it('starts empty for a save from before it, with no offer and no tip of its own', () => {
    const { messages: _, ...old } = start()
    const s = hydrate(JSON.parse(JSON.stringify(old)), noon(0))
    expect([s.messages, offersIntro(s), s.settings.foldCantrips]).toEqual([[], false, false])
  })
})
