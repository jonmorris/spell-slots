import { expect, it } from 'vitest'
import { isWhole } from './backup'
import { addDays } from './date'
import { progressGrid } from './grid'
import { getDay, initialState, makeSpell, reducer, xpEarned, xpLog } from './state'
import { hydrate } from './storage'
import type { GameState, Item } from './types'

/* Quests and campaigns are out for now. A save from when they were in loses nothing: see
   docs/DECISIONS.md, "Quests and campaigns are out for now". */

const noon = (day: number) => new Date(2027, 2, 1 + day, 12).getTime()
const [YESTERDAY, TODAY] = ['2027-03-01', '2027-03-02']

const item = (id: string, more: Partial<Item>): Item => ({ id, spellId: `run:${id}`, name: id, cue: '', target: null, tier: null, done: false, doneAt: null, ...more })

/** Someone with one of each under way, who did some of it yesterday and finished a quest today. */
function before(): GameState {
  const s = initialState(noon(0))
  const task = (id: string, doneOn: string | null) => ({ id, name: id, doneOn })
  return {
    ...s, onboarded: true, today: TODAY, xp: 10 + 2 + 2 + 5 + 2 + 20,
    spells: [makeSpell({ id: 'piano', name: 'Practice piano' })],
    days: {
      [YESTERDAY]: {
        date: YESTERDAY, cantrips: [], finishedWith: ['sink'],
        items: [item('sink', { done: true, xp: 10, runId: 'run', step: 'sink' })],
        extras: [{ id: 'dates', name: 'Pick the dates', spellId: null, questId: 'trip' }, { id: 'side', name: 'Return the package', spellId: null }],
      },
      [TODAY]: {
        date: TODAY, cantrips: [], extras: [{ id: 'pack', name: 'Pack', spellId: null, questId: 'trip' }],
        items: [item('counters', { repeat: true, runId: 'run', step: 'counters' })],
      },
    },
    sideQuest: { id: 'side', name: 'Return the package', doneOn: YESTERDAY },
    quests: [
      { id: 'trip', name: 'Trip', startedOn: YESTERDAY, aside: false, doneOn: TODAY, groups: [{ id: 'g', name: '', tasks: [task('dates', YESTERDAY), task('pack', TODAY)] }] },
      { id: 'gifts', name: 'Gifts', startedOn: YESTERDAY, aside: true, doneOn: null, groups: [{ id: 'g2', name: 'Dad', tasks: [task('buy', null)] }] },
    ],
    runs: [{ id: 'run', campaignId: 'kitchen-reset', name: 'Kitchen reset', spellId: null, earlier: [], startsOn: YESTERDAY, endsOn: null, filledFor: TODAY, skipped: [], doneOn: null, leftOn: null }],
    campaigns: [{ id: 'recital', name: 'Recital', startedOn: YESTERDAY, doneOn: null, milestones: [{ id: 'm', name: 'Learn it', needed: 1, spellIds: ['piano'], doneOn: null, byHand: false }] }],
    accomplishments: [{ id: 'a', kind: 'quest', sourceId: 'trip', name: 'Trip', date: TODAY, xp: 20 }],
  }
}

const kept = ({ quests, runs, campaigns, sideQuest, accomplishments }: GameState) => ({ quests, runs, campaigns, sideQuest, accomplishments })
const open = (day: number) => hydrate(JSON.parse(JSON.stringify(before())), noon(day))

it('opens a save with quests and campaigns, and keeps all of it with its XP', () => {
  const s = open(1)
  expect(isWhole(s)).toBe(true)
  expect(kept(s)).toEqual(kept(before()))
  expect([s.xp, xpLog(s).other, xpEarned(s, TODAY)]).toEqual([before().xp, 0, 22])
})

it('still casts what a campaign had already prepared, and prepares nothing more', () => {
  const s = open(1)
  const cast = reducer(s, { type: 'toggleItem', itemId: 'counters' })
  expect([cast.xp - s.xp, reducer(cast, { type: 'toggleItem', itemId: 'counters' }).xp]).toEqual([15, s.xp])
  const later = reducer(cast, { type: 'tick', now: noon(3) })
  expect([kept(later), later.xp]).toEqual([kept(before()), cast.xp])
  expect([later.today, addDays(later.today, 1)].flatMap((d) => getDay(later, d).items)).toEqual([])
})

it('keeps the names of past quests and campaigns on the Progress grid', () => {
  const rows = progressGrid(open(1), 12).groups.map((g) => [g.id, g.rows.map((r) => r.name)])
  expect(rows).toEqual([['own', ['Kitchen reset']], ['quests', ['Trip', 'Side quests']]])
})

it('does not call a spell a repeat because a month had prepared the easier one', () => {
  let s = reducer(before(), { type: 'debugEarnTier' })
  const { catalogId } = s.earned[0]
  const easy = s.spells[s.spells.length - 1]
  const tomorrow = addDays(TODAY, 1)
  s = { ...s, days: { ...s.days, [tomorrow]: { date: tomorrow, cantrips: [], extras: [], items: [item('month', { spellId: easy.id, name: easy.name, repeat: true, runId: 'month' })] } } }
  s = reducer(s, { type: 'moveUp', catalogId })
  const hard = s.spells.find((x) => x.catalogId === catalogId)!
  expect(getDay(s, tomorrow).items.map((i) => [i.spellId, Boolean(i.repeat)])).toEqual([[hard.id, false]])
})
