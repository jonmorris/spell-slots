import { describe, expect, it } from 'vitest'
import { isWhole } from './backup'
import { PAID_TASKS, XP } from './config'
import { addDays } from './date'
import { BOX_STEP, hintFor, INTRO, INTRO_ID } from './intro'
import { offersIntro } from './messages'
import { nextTask, questsToday, tasksOf } from './quests'
import { getDay, initialState, reducer, xpEntries, type Action } from './state'
import type { GameState } from './types'

const noon = (day: number) => new Date(2026, 2, 1 + day, 12).getTime()
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state)
const intro = (s: GameState) => s.quests.find((q) => q.id === INTRO_ID)!
const done = (s: GameState) => tasksOf(intro(s)).filter((t) => t.doneOn).map((t) => t.id)
const spell = (id: string, ward?: boolean): Action => ({ type: 'addSpell', id, spell: { name: id, ...(ward ? { ward } : {}) } })
const prepare = (s: GameState, spellId: string, ahead = 0): Action => ({ type: 'prepare', date: addDays(s.today, ahead), spellId })

/** Someone who picked and prepared a spell and a cantrip in setup. */
const newcomer = () => {
  const s = initialState(noon(0))
  return run(s, { type: 'addSpell', id: 'walk', spell: { name: 'Walk', catalogId: 'walk' } }, prepare(s, 'walk'), { type: 'enroll', cantripId: 'bed' }, { type: 'finishSetup' }, { type: 'acceptIntro' })
}
const cast = (s: GameState): Action => ({ type: 'toggleItem', itemId: getDay(s, s.today).items[0].id })

describe('the intro quest', () => {
  it('starts once it is accepted, with nothing done', () => {
    const s = newcomer()
    expect(questsToday(s)).toEqual([intro(s)])
    expect([done(s), s.xp, isWhole(s)]).toEqual([[], 0, true])
    expect(tasksOf(intro(s)).every((t) => hintFor(t.id))).toBe(true)
  })

  it('completes each step when it is done, in any order', () => {
    let s = newcomer()
    const after = (step: string, ...actions: Action[]) => {
      expect(done(s)).not.toContain(step)
      s = run(s, ...actions)
      expect(done(s)).toContain(step)
    }
    after(BOX_STEP, { type: 'toggleTask', questId: INTRO_ID, taskId: BOX_STEP })
    after('intro-xp', { type: 'look', at: 'xp' })
    after('intro-tree', { type: 'look', at: 'tree' })
    after('intro-cast', cast(s))
    after('intro-cantrip', { type: 'toggleCantrip', cantripId: 'bed' } as Action)
    after('intro-own', spell('paint'))
    after('intro-ahead', prepare(s, 'paint', 1))
    expect(nextTask(intro(s))?.task.id).toBe('intro-level')
    after('intro-level', { type: 'debugLevelUp' }, { type: 'claimLevel' })
    after('intro-ward', spell('sugar', true), prepare(s, 'sugar', 1))
    expect(intro(s).doneOn).toBe(s.today)
    expect(done(s)).toHaveLength(INTRO.flatMap((g) => g.steps).length)
  })

  it('pays like any other quest task, up to the same limit', () => {
    let s = run(newcomer(), { type: 'look', at: 'tree' })
    expect(xpEntries(s, s.today)).toEqual([{ id: 'intro-tree', name: 'Visit the skill tree', xp: XP.extra }])
    s = run(s, { type: 'look', at: 'tree' }, { type: 'look', at: 'xp' }, spell('a'), prepare(s, 'a', 1), { type: 'look', at: 'xp' })
    expect(done(s)).toHaveLength(4)
    expect(s.xp).toBe(PAID_TASKS * XP.extra + XP.ahead)
  })

  it('keeps a step when what did it is undone, and never pays twice', () => {
    const s = newcomer()
    const undone = run(s, cast(s), cast(s))
    expect([done(undone), undone.xp]).toEqual([['intro-cast'], XP.extra])
    expect(run(undone, cast(s)).xp).toBe(run(s, cast(s)).xp)
  })

  it('can’t be edited, or ticked by hand past the first step', () => {
    const s = newcomer()
    expect(run(s, { type: 'toggleTask', questId: INTRO_ID, taskId: 'intro-cast' })).toEqual(s)
    expect(run(s, { type: 'saveQuest', quest: { ...intro(s), name: 'Mine' } })).toEqual(s)
  })

  it('waits while it is set aside, and stays gone once deleted', () => {
    const s = newcomer()
    expect(done(run(s, { type: 'setAside', questId: INTRO_ID, aside: true }, { type: 'look', at: 'tree' }))).toEqual([])
    const gone = run(s, { type: 'deleteQuest', questId: INTRO_ID }, cast(s))
    expect(gone.quests).toEqual([])
  })

  it('doesn’t count what a new day or a backup brings', () => {
    let s = run(newcomer(), { type: 'setRepeat', spellId: 'walk', weekdays: [0, 1, 2, 3, 4, 5, 6] })
    const before = done(s)
    s = run(s, { type: 'tick', now: noon(1) })
    expect(getDay(s, addDays(s.today, 1)).items).toHaveLength(1)
    expect(done(s)).toEqual(before)
  })

  it('is only offered at first, and leaves out what was already tried', () => {
    const offered = run(initialState(noon(0)), spell('walk'), { type: 'prepare', date: initialState(noon(0)).today, spellId: 'walk' }, { type: 'finishSetup' })
    expect([offered.quests, offersIntro(offered)]).toEqual([[], true])
    const s = run(offered, cast(offered), { type: 'acceptIntro' })
    expect(tasksOf(intro(s)).map((t) => t.id)).not.toContain('intro-cast')
    expect(nextTask(intro(s))?.task.id).toBe(BOX_STEP)
    expect(offersIntro(s)).toBe(false)
    expect(run(s, { type: 'acceptIntro' })).toEqual(s)
  })

  it('can be offered again for testing', () => {
    const s = run(newcomer(), { type: 'look', at: 'tree' }, { type: 'debugIntro' })
    expect([s.quests.length, offersIntro(s)]).toEqual([0, true])
    expect(done(run(s, { type: 'acceptIntro' }))).toEqual([])
  })
})
