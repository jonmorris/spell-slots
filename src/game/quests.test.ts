import { describe, expect, it } from 'vitest'
import { isWhole } from './backup'
import { FINISH_DAYS, PAID_TASKS, XP } from './config'
import { progressGrid } from './grid'
import { momentOf } from './moments'
import { fromTemplate, nextTask, questsToday, taskLabel, tasksOf, TEMPLATES, type QuestDraft } from './quests'
import { getDay, initialState, reducer, totals, xpEntries, xpLog, type Action } from './state'
import { hydrate } from './storage'
import type { GameState } from './types'

const noon = (day: number) => new Date(2026, 2, 1 + day, 12).getTime()
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const toDay = (s: GameState, day: number) => run(s, { type: 'tick', now: noon(day) })
const list = (id: string, ...names: string[]): QuestDraft => ({
  id, name: id, groups: [{ id: `${id}-g`, name: '', tasks: names.map((name) => ({ id: `${id}-${name}`, name })) }],
})
const save = (quest: QuestDraft): Action => ({ type: 'saveQuest', quest })
const tick = (questId: string, name: string): Action => ({ type: 'toggleTask', questId, taskId: `${questId}-${name}` })
const start = (...drafts: QuestDraft[]) => run(initialState(noon(0)), ...drafts.map(save))
const quest = (s: GameState, id = 'Q') => s.quests.find((q) => q.id === id)!

describe('making a quest', () => {
  it('gives each person every task that was kept', () => {
    const gifts = fromTemplate(TEMPLATES[0], ['Ana', 'Ben'], ['Buy it', 'Wrap it'])
    expect(gifts.groups.map((g) => [g.name, g.tasks.map((t) => t.name)])).toEqual([['Ana', ['Buy it', 'Wrap it']], ['Ben', ['Buy it', 'Wrap it']]])
    expect(new Set(gifts.groups.flatMap((g) => g.tasks.map((t) => t.id))).size).toBe(4)
  })

  it('names it after the answer, and has a name without one', () => {
    for (const t of TEMPLATES) expect(fromTemplate(t, [], ['Something']).name).toBeTruthy()
    expect(fromTemplate(TEMPLATES[1], ['The coast'], ['Pack']).name).toBe('Trip: The coast')
  })

  it('needs a name and a task, and drops blanks', () => {
    expect(start({ ...list('Q', 'a'), name: ' ' }).quests).toEqual([])
    expect(start(list('Q')).quests).toEqual([])
    expect(start(list('Q', '  ')).quests).toEqual([])
    expect(tasksOf(quest(start(list('Q', ' a ', ' ')))).map((t) => t.name)).toEqual(['a'])
  })

  it('uses no slot', () => {
    const s = start(list('Q', 'a'))
    expect(getDay(s, s.today).items).toEqual([])
  })
})

describe('doing a quest', () => {
  it('suggests the first task left, but any can be done', () => {
    const s = run(start(list('Q', 'a', 'b', 'c')), tick('Q', 'b'))
    expect(nextTask(quest(s))?.task.name).toBe('a')
    expect(nextTask(quest(run(s, tick('Q', 'a'))))?.task.name).toBe('c')
  })

  it('records the task with its group, and undoing takes the record and XP back', () => {
    const draft = list('Q', 'a', 'b')
    draft.groups[0].name = 'Ana'
    const before = start(draft)
    const done = run(before, tick('Q', 'a'))
    expect(xpEntries(done, done.today)).toEqual([{ id: 'Q-a', name: 'Ana: a', xp: XP.extra }])
    expect(taskLabel(quest(done).groups[0], quest(done).groups[0].tasks[0])).toBe('Ana: a')
    expect(totals(done).extras).toBe(1)
    const undone = run(done, tick('Q', 'a'))
    expect([undone.xp, totals(undone).extras, quest(undone)]).toEqual([0, 0, quest(before)])
  })

  it('can only be undone on the same day', () => {
    const s = toDay(run(start(list('Q', 'a', 'b')), tick('Q', 'a')), 1)
    expect(run(s, tick('Q', 'a'))).toEqual(s)
  })

  it('is finished with its last task, stays on today for the day, and undoing opens it again', () => {
    const s = run(start(list('Q', 'a')), tick('Q', 'a'))
    expect(quest(s).doneOn).toBe(s.today)
    expect(s.accomplishments.map((a) => [a.kind, a.name])).toEqual([['quest', 'Q']])
    expect(questsToday(s)).toHaveLength(1)
    expect(questsToday(toDay(s, 1))).toEqual([])
    const undone = run(s, tick('Q', 'a'))
    expect([quest(undone).doneOn, undone.accomplishments, undone.xp]).toEqual([null, [], 0])
  })

  it('marks a task done, but not undoing it', () => {
    const before = start(list('Q', 'a', 'b'))
    const done = run(before, tick('Q', 'a'))
    expect(momentOf(before, tick('Q', 'a'), done)).toBe('cast')
    expect(momentOf(done, tick('Q', 'a'), run(done, tick('Q', 'a')))).toBeNull()
  })
})

describe('changing a quest', () => {
  it('never completes anything, whatever the draft says', () => {
    const draft = list('Q', 'a')
    const sneaky = { ...draft, groups: [{ ...draft.groups[0], tasks: [{ id: 'Q-a', name: 'a', doneOn: '2026-03-01' }] }] }
    const s = start(sneaky)
    expect(tasksOf(quest(s))[0].doneOn).toBeNull()
    expect(s.xp).toBe(0)
  })

  it('keeps what is done, and opens a quest finished today when a task is added', () => {
    const s = run(start(list('Q', 'a')), tick('Q', 'a'), save(list('Q', 'a', 'b')))
    expect(tasksOf(quest(s)).map((t) => Boolean(t.doneOn))).toEqual([true, false])
    expect([quest(s).doneOn, s.accomplishments]).toEqual([null, []])
  })

  it('never finishes a quest, which waits on today for a tick when its last open task is taken out', () => {
    const s = run(toDay(run(start(list('Q', 'a', 'b')), tick('Q', 'a')), 1), save(list('Q', 'a')))
    expect([quest(s).doneOn, nextTask(quest(s)), questsToday(s).length, s.accomplishments]).toEqual([null, null, 1, []])
    const done = run(s, { type: 'finishQuest', questId: 'Q' })
    expect([quest(done).doneOn, done.accomplishments.length, done.xp]).toEqual([done.today, 1, XP.extra])
    const early = start(list('Q', 'a'))
    expect(run(early, { type: 'finishQuest', questId: 'Q' })).toEqual(early)
  })

  it('leaves one finished on an earlier day alone', () => {
    const s = toDay(run(start(list('Q', 'a')), tick('Q', 'a')), 1)
    expect(run(s, save(list('Q', 'a', 'b')))).toEqual(s)
  })

  it('keeps the history and XP of a task or quest that is removed', () => {
    const s = run(start(list('Q', 'a', 'b')), tick('Q', 'a'))
    for (const after of [run(s, save(list('Q', 'b'))), run(s, { type: 'deleteQuest', questId: 'Q' })])
      expect([after.xp, totals(after).extras]).toEqual([XP.extra, 1])
  })

  it('takes one set aside off today and brings it back as it was', () => {
    const s = run(start(list('Q', 'a', 'b')), tick('Q', 'a'))
    const aside = run(s, { type: 'setAside', questId: 'Q', aside: true })
    expect([questsToday(aside), aside.xp, run(aside, tick('Q', 'b')) === aside]).toEqual([[], s.xp, true])
    expect(run(aside, { type: 'setAside', questId: 'Q', aside: false })).toEqual(s)
  })
})

describe('quest XP', () => {
  it('pays for the first few tasks a day, with a side quest among them', () => {
    const s = run(start(list('Q', 'a', 'b', 'c', 'd', 'e')), { type: 'takeSideQuest', name: 'Side' }, { type: 'toggleSideQuest' }, tick('Q', 'a'), tick('Q', 'b'), tick('Q', 'c'))
    expect(s.xp).toBe(PAID_TASKS * XP.extra)
    expect(totals(s).extras).toBe(4)
    // One that wasn't paid takes the place of one undone.
    expect(run(s, tick('Q', 'a')).xp).toBe(PAID_TASKS * XP.extra)
    expect(run(s, tick('Q', 'a'), tick('Q', 'b')).xp).toBe((PAID_TASKS - 1) * XP.extra)
    expect(run(toDay(s, 1), tick('Q', 'd')).xp).toBe((PAID_TASKS + 1) * XP.extra)
  })

  const days = Array.from({ length: FINISH_DAYS }, (_, i) => String(i))
  /** One task of each quest a day, until they are finished. */
  const work = (s: GameState, ids: string[], names = days) =>
    names.reduce((state, name, i) => run(i ? toDay(state, i) : state, ...ids.map((id) => tick(id, name))), s)

  it('pays for finishing one worked on for enough days, and takes it back', () => {
    const s = work(start(list('Q', ...days)), ['Q'])
    expect(s.xp).toBe(FINISH_DAYS * XP.extra + XP.finish)
    expect(run(s, tick('Q', days[FINISH_DAYS - 1])).xp).toBe((FINISH_DAYS - 1) * XP.extra)
    const quick = work(start(list('Q', ...days.slice(1))), ['Q'], days.slice(1))
    expect(quick.xp).toBe((FINISH_DAYS - 1) * XP.extra)
  })

  it('counts each day towards one finish only', () => {
    const s = work(start(list('Q', ...days), list('R', ...days)), ['Q', 'R'])
    expect(s.accomplishments).toHaveLength(2)
    expect(s.xp).toBe(2 * FINISH_DAYS * XP.extra + XP.finish)
  })

  it('pays for two that overlap without sharing a day', () => {
    let s = start(list('Q', ...days), list('R', ...days))
    const turns = ['Q', 'Q', 'Q', 'R', 'R', 'R', 'R', 'Q', 'Q', 'R']
    turns.forEach((id, day) => { s = run(toDay(s, day), tick(id, days[turns.slice(0, day).filter((t) => t === id).length])) })
    expect(s.accomplishments.map((a) => a.xp)).toEqual([XP.finish, XP.finish])
  })

  it('adds up in the XP log, also for a day with more things on it from before the limit', () => {
    const s = start(list('Q', 'a'))
    const extras = [1, 2, 3, 4, 5].map((n) => ({ id: `x${n}`, name: `Thing ${n}`, spellId: null }))
    const old = toDay({ ...s, xp: 10, days: { [s.today]: { ...getDay(s, s.today), extras } } }, 1)
    expect(old.xp).toBe(10)
    const log = xpLog(old)
    expect(log.days.reduce((sum, d) => sum + d.xp, 0) + log.other).toBe(10)
  })
})

describe('keeping quests', () => {
  it('gives each quest its own row on the Progress grid', () => {
    const s = run(start(list('Q', 'a', 'b'), list('R', 'a', 'b')), tick('Q', 'a'), tick('R', 'a'), tick('R', 'b'), { type: 'deleteQuest', questId: 'Q' })
    expect(progressGrid(s, 4).groups[0].rows.map((r) => r.name).sort()).toEqual(['Other quests', 'R'])
  })

  it('survives saving, and an older save opens without any', () => {
    const s = run(start(list('Q', 'a', 'b')), tick('Q', 'a'))
    expect(hydrate(JSON.parse(JSON.stringify(s)), noon(0))).toEqual(s)
    const { quests: _, ...old } = initialState(noon(0))
    expect(hydrate(JSON.parse(JSON.stringify(old)), noon(0)).quests).toEqual([])
  })

  it('turns away a backup with a broken one', () => {
    const s = start(list('Q', 'a'))
    expect(isWhole(s)).toBe(true)
    expect(isWhole({ ...s, quests: [{ ...s.quests[0], groups: [{ id: 'g', name: 'G', tasks: [{ id: 't', name: 3 }] }] }] })).toBe(false)
  })
})
