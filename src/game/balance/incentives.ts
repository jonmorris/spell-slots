import { ABILITIES } from '../abilities'
import { BOOKS, CANTRIPS } from '../catalog'
import { FINISH_DAYS, HIGHEST_LIMIT, MAX_LEVEL, PAID_CASTS, PAID_TASKS, levelInfo } from '../config'
import { addDays } from '../date'
import { openRuns, planOf } from '../campaigns'
import { fromTemplate, TEMPLATES, tasksOf } from '../quests'
import { suggestedSideQuest } from '../sidequests'
import { capacity, getDay, newId, type Action } from '../state'
import { tierOf } from '../tiers'
import type { AbilityId, Campaign, GameState } from '../types'
import { castCantrips, castSpells, knowCantrips, monthOf, monthOfPlans, run } from './players'

/** Ways the XP rules reward the wrong thing. Every plan at the top level is tried. */
export function planProblems(): string[] {
  const slots = levelInfo(MAX_LEVEL).slots
  const month = (prepares: number, casts: number) => monthOfPlans(MAX_LEVEL, prepares, casts)
  const table = Array.from({ length: slots + 1 }, (_, p) => Array.from({ length: p + 1 }, (_, c) => month(p, c)))
  const problems: string[] = []
  for (let p = 1; p <= slots; p++) {
    for (let c = 1; c <= p; c++) {
      if (table[p][c] <= table[p][c - 1]) problems.push(`Casting ${c} of ${p} gives no more than casting ${c - 1}`)
      if (table[p][c] <= table[c - 1][c - 1]) problems.push(`Casting ${c} of ${p} gives no more than finishing a plan of ${c - 1}`)
      if (c < p && table[c][c] <= table[p][c]) problems.push(`Finishing a plan of ${c} gives no more than casting ${c} of ${p}`)
    }
  }
  return problems
}

/**
 * Tricks the check already found, waiting for the owner to choose a fix. The test fails on
 * any other, and on one here that no longer works, so take it off once it is fixed.
 */
export const WAITING: string[] = []

export interface Trick {
  id: string
  name: string
  level: number
  /** XP from a month of the trick, then of the ordinary way to do the same amount. */
  trick: number
  ordinary: number
}

const abilityLevel = (id: AbilityId) => ABILITIES.find((a) => a.id === id)!.level
const withAbility = (s: GameState, id: AbilityId) => run(s, { type: 'setAbility', id, on: true })
const itemToday = (s: GameState, spellId: string) => getDay(s, s.today).items.find((i) => i.spellId === spellId)!

/** Fills today with spells the player wrote, once, and prepares the same ones after that. */
function ownSpells(s: GameState, count: number, extra = {}): GameState {
  const missing = Array.from({ length: Math.max(0, count - s.spells.length) }, (_, i): Action => ({
    type: 'addSpell', spell: { name: `Own ${s.spells.length + i}`, ...extra },
  }))
  const added = run(s, ...missing)
  return run(added, { type: 'prepareAll', date: added.today, spellIds: added.spells.slice(0, count).map((x) => x.id) })
}

/** Casts one spell a day, starts a campaign with it this often, and marks each done by hand after a week. */
function weekly(state: GameState, every: number): GameState {
  let s = castSpells(ownSpells(withAbility(state, 'campaigns'), 1))
  const save = (campaign: Campaign) => { s = run(s, { type: 'saveCampaign', campaign }) }
  if (new Date(`${s.today}T12:00`).getDate() % every === 1 % every) {
    const spellIds = [s.spells[0].id]
    save({ id: newId(), name: 'Week', startedOn: s.today, doneOn: null, milestones: [{ id: newId(), name: 'Week', needed: 99, spellIds, doneOn: null, byHand: false }] })
  }
  for (const c of s.campaigns) {
    if (!c.doneOn && c.startedOn <= addDays(s.today, -6)) save({ ...c, milestones: c.milestones.map((m) => ({ ...m, byHand: true })) })
  }
  return s
}

/** Starts a quest with this many tasks and ticks some of them. */
function tickQuest(state: GameState, tasks: number, ticked = tasks): GameState {
  const quest = fromTemplate(TEMPLATES[1], [], Array.from({ length: tasks }, (_, i) => `Task ${i}`))
  const s = run(state, { type: 'saveQuest', quest })
  return run(s, ...tasksOf(s.quests[s.quests.length - 1]).slice(0, ticked).map((t): Action => ({ type: 'toggleTask', questId: quest.id, taskId: t.id })))
}

/** Runs the ready-made plan, leaving out all but the fewest steps that pay for finishing it. */
function shortPlan(state: GameState): GameState {
  let s = state
  if (openRuns(s).length === 0) {
    s = run(s, { type: 'startRun', campaignId: 'calmer-house' })
    const [open] = openRuns(s)
    const steps = planOf(s, open).flatMap((d) => d.steps)
    s = run(s, ...steps.slice(FINISH_DAYS).map((x): Action => ({ type: 'skipStep', runId: open.id, stepId: x.id })))
  }
  return castSpells(s)
}

/** Casts the same spells every day, with a month going for some of them. */
function months(state: GameState, count: number): GameState {
  const s = ownSpells(state, capacity(state))
  return castSpells(run(s, ...s.spells.slice(0, count).map((x): Action => ({ type: 'startRun', campaignId: 'own-month', spellId: x.id }))))
}

/** Ticks one task in each open quest a day. Each has a task for every day it needs before finishing pays. */
function tickEach(state: GameState, atOnce: number): GameState {
  const open = state.quests.filter((q) => !q.doneOn)
  const s = open.length > 0 ? state : Array.from({ length: atOnce }).reduce<GameState>((x) => tickQuest(x, FINISH_DAYS, 0), state)
  return run(s, ...s.quests.flatMap((q): Action[] => {
    const next = tasksOf(q).find((t) => !t.doneOn)
    return next ? [{ type: 'toggleTask', questId: q.id, taskId: next.id }] : []
  }))
}

/** Easy ways someone might farm XP, each against an honest month. */
export function tricks(): Trick[] {
  const full = (level: number) => monthOf(level, (s) => castSpells(ownSpells(s, capacity(s))))
  const [tiers, goals, campaigns] = [abilityLevel('ladders'), abilityLevel('goals'), abilityLevel('campaigns')]
  const slots = levelInfo(MAX_LEVEL).slots
  const oneSpell = monthOf(MAX_LEVEL, (s) => castSpells(ownSpells(s, 1)))
  const cantrips = monthOf(MAX_LEVEL, (s) => castCantrips(knowCantrips(s), PAID_CASTS))
  const oneQuest = (s: GameState) => run(s, { type: 'takeSideQuest', name: suggestedSideQuest(s.today) }, { type: 'toggleSideQuest' })

  const planning = monthOf(MAX_LEVEL, (s) => {
    const own = run(s, ...(s.spells.length ? [] : [{ type: 'addSpell', spell: { name: 'Own' } } as Action]))
    return run(own, { type: 'prepare', date: addDays(own.today, 1), spellId: own.spells[0].id })
  })

  return [
    {
      id: 'campaigns', name: 'Make a campaign with one milestone, mark it done by hand, five times a day', level: campaigns,
      ordinary: full(campaigns),
      trick: monthOf(campaigns, (s) => Array.from({ length: 5 }).reduce<GameState>((state) => run(state, {
        type: 'saveCampaign',
        campaign: { id: newId(), name: 'Quick', startedOn: state.today, doneOn: null, milestones: [{ id: newId(), name: 'Quick', needed: 1, spellIds: [], doneOn: null, byHand: true }] },
      }), withAbility(s, 'campaigns'))),
    },
    {
      id: 'stacked-campaigns', name: 'Start a campaign every day with the same spell, and mark each done after a week', level: campaigns,
      ordinary: monthOf(campaigns, (s) => weekly(s, FINISH_DAYS)),
      trick: monthOf(campaigns, (s) => weekly(s, 1)),
    },
    {
      id: 'goals', name: 'Fill every slot with multi-day spells that take one session', level: goals,
      ordinary: full(goals),
      trick: monthOf(goals, (state) => {
        let s = withAbility(state, 'goals')
        for (let i = 0; i < capacity(state); i++) {
          const id = newId()
          s = run(s, { type: 'addSpell', id, prepare: s.today, spell: { name: 'Quick', goal: { total: 1, start: 0, unit: 'page', session: 1, finishedOn: null } } })
          s = run(s, { type: 'toggleItem', itemId: itemToday(s, id).id }, { type: 'finishGoal', spellId: id })
        }
        return s
      }),
    },
    {
      id: 'custom-tiers', name: 'Give your own spells three tiers and only ever cast the third', level: tiers,
      ordinary: monthOfPlans(tiers, slots, slots, { moving: 'all' }),
      trick: monthOf(tiers, (state) => {
        const s = ownSpells(withAbility(state, 'ladders'), capacity(state), { tiers: ['1', '2', '3'], target: 3 })
        return castSpells(s)
      }),
    },
    {
      id: 'saying-ready', name: 'Say you can already do the hardest spells, and only ever cast those', level: MAX_LEVEL,
      ordinary: monthOfPlans(MAX_LEVEL, slots, slots, { moving: 'all' }),
      trick: monthOf(MAX_LEVEL, (state) => {
        const hardest = BOOKS.filter((b) => !b.ward).flatMap((b) => b.higher).filter((e) => tierOf(e.id) === 3).slice(0, slots)
        return castSpells(run(state, ...hardest.flatMap((e): Action[] => [
          { type: 'sayReady', catalogId: e.id },
          { type: 'addFromBook', catalogId: e.id, prepare: state.today },
        ])))
      }),
    },
    {
      id: 'tapping', name: 'Raise every cantrip’s daily limit and keep tapping', level: MAX_LEVEL, ordinary: cantrips,
      trick: monthOf(MAX_LEVEL, (state) => {
        const s = knowCantrips(state)
        const raised = run(s, ...s.cantrips.map((e): Action => ({ type: 'setCastLimit', cantripId: e.cantripId, limit: HIGHEST_LIMIT })))
        return castCantrips(raised, HIGHEST_LIMIT)
      }),
    },
    {
      id: 'swapping', name: 'Cast cantrips, then turn them off and others on, all day', level: MAX_LEVEL, ordinary: cantrips,
      trick: monthOf(MAX_LEVEL, (state) =>
        CANTRIPS.reduce((s, c) => {
          const on = run(s, { type: 'enroll', cantripId: c.id })
          const done = getDay(on, on.today).cantrips.some((x) => x.cantripId === c.id)
            ? run(on, ...Array.from({ length: Math.min(PAID_CASTS, c.limit ?? 1) }, (): Action => ({ type: 'toggleCantrip', cantripId: c.id })))
            : on
          return run(done, { type: 'unenroll', cantripId: c.id })
        }, state)),
    },
    {
      id: 'writing', name: 'Write a cantrip, cast it, delete it and write another', level: MAX_LEVEL, ordinary: cantrips,
      trick: monthOf(MAX_LEVEL, (state) => Array.from({ length: 12 }).reduce<GameState>((s) => {
        const cantripId = newId()
        const on = run(s, { type: 'writeCantrip', cantripId, name: 'Quick', limit: PAID_CASTS }, { type: 'enroll', cantripId })
        return run(on, ...Array.from({ length: PAID_CASTS }, (): Action => ({ type: 'toggleCantrip', cantripId })), { type: 'saveCantrip', cantripId, on: false })
      }, state)),
    },
    {
      id: 'undoing', name: 'Cast a spell and undo it, over and over', level: MAX_LEVEL, ordinary: oneSpell,
      trick: monthOf(MAX_LEVEL, (state) => [1, 2, 3, 4, 5].reduce((s) => castSpells(s), ownSpells(state, 1))),
    },
    {
      id: 'deleting', name: 'Cast a spell, delete it, and do it again', level: MAX_LEVEL, ordinary: full(MAX_LEVEL),
      trick: monthOf(MAX_LEVEL, (state) => Array.from({ length: 10 }).reduce<GameState>((s) => {
        const id = newId()
        const added = run(s, { type: 'addSpell', id, prepare: s.today, spell: { name: 'Quick' } })
        const item = itemToday(added, id)
        return run(item ? run(added, { type: 'toggleItem', itemId: item.id }) : added, { type: 'deleteSpell', id })
      }, state)),
    },
    {
      id: 'one-at-a-time', name: 'Prepare one spell, cast it, prepare the next, so the plan is finished again and again', level: MAX_LEVEL,
      ordinary: full(MAX_LEVEL),
      trick: monthOf(MAX_LEVEL, (state) => Array.from({ length: slots }).reduce<GameState>((s, _, i) => {
        const more = ownSpells(s, i + 1)
        const item = getDay(more, more.today).items.find((x) => !x.done)
        return item ? run(more, { type: 'toggleItem', itemId: item.id }) : more
      }, state)),
    },
    {
      id: 'planning', name: 'Prepare tomorrow and clear it, over and over', level: MAX_LEVEL,
      ordinary: planning,
      trick: monthOf(MAX_LEVEL, (state) => {
        const date = addDays(state.today, 1)
        const own = run(state, ...(state.spells.length ? [] : [{ type: 'addSpell', spell: { name: 'Own' } } as Action]))
        return [1, 2, 3, 4, 5].reduce((s) => {
          const ready = run(s, { type: 'prepare', date, spellId: own.spells[0].id })
          return run(ready, { type: 'unprepare', date, itemId: getDay(ready, date).items[0].id })
        }, own)
      }),
    },
    {
      id: 'resting', name: 'Choose to rest tomorrow and undo it, over and over', level: MAX_LEVEL, ordinary: planning,
      trick: monthOf(MAX_LEVEL, (state) => {
        const date = addDays(state.today, 1)
        return run(state, ...[true, false, true, false, true].map((on): Action => ({ type: 'setRest', date, on })))
      }),
    },
    {
      id: 'repeats', name: 'Set every slot to repeat instead of preparing for tomorrow', level: MAX_LEVEL,
      ordinary: monthOfPlans(MAX_LEVEL, slots, slots, { ahead: true }),
      trick: monthOfPlans(MAX_LEVEL, slots, slots, { repeats: true }),
    },
    {
      id: 'quest-tasks', name: 'Write a quest with 20 small tasks every day and tick them all', level: MAX_LEVEL,
      ordinary: monthOf(MAX_LEVEL, (s) => tickQuest(s, PAID_TASKS)),
      trick: monthOf(MAX_LEVEL, (s) => tickQuest(s, 20)),
    },
    {
      id: 'quick-quests', name: 'Write a quest with one task, tick it and delete it, ten times a day', level: MAX_LEVEL,
      ordinary: monthOf(MAX_LEVEL, (s) => tickQuest(s, PAID_TASKS)),
      trick: monthOf(MAX_LEVEL, (state) => Array.from({ length: 10 }).reduce<GameState>((s) => {
        const ticked = tickQuest(s, 1)
        return run(ticked, { type: 'deleteQuest', questId: ticked.quests[ticked.quests.length - 1].id })
      }, state)),
    },
    {
      id: 'stacked-quests', name: 'Keep ten quests going at once and finish them all on the same day', level: MAX_LEVEL,
      ordinary: monthOf(MAX_LEVEL, (s) => tickEach(s, PAID_TASKS)),
      trick: monthOf(MAX_LEVEL, (s) => tickEach(s, 10)),
    },
    {
      id: 'short-plan', name: 'Start a ready-made campaign and leave out nearly all of it, again and again', level: MAX_LEVEL,
      // A spell a day and a small quest, which finishes as often.
      ordinary: monthOf(MAX_LEVEL, (s) => tickEach(castSpells(ownSpells(s, 1)), 1)),
      trick: monthOf(MAX_LEVEL, shortPlan),
    },
    {
      id: 'stacked-months', name: 'Run a month for every spell at once', level: MAX_LEVEL,
      ordinary: monthOf(MAX_LEVEL, (s) => months(s, 1)),
      trick: monthOf(MAX_LEVEL, (s) => months(s, 99)),
    },
    {
      id: 'side-quests', name: 'Do one side quest after another', level: MAX_LEVEL, ordinary: monthOf(MAX_LEVEL, oneQuest),
      trick: monthOf(MAX_LEVEL, (state) => [1, 2, 3, 4].reduce((s) => {
        const quest = run(s, { type: 'takeSideQuest', name: 'Quick' })
        return run(quest, ...(quest.sideQuest?.doneOn === quest.today ? [] : [{ type: 'toggleSideQuest' } as Action]), { type: 'dropSideQuest' })
      }, state)),
    },
  ]
}

/** XP a day at the top level from casting every known cantrip as often as it pays. */
export const cantripsADay = (): number => monthOf(MAX_LEVEL, (s) => castCantrips(knowCantrips(s), PAID_CASTS)) / 30
