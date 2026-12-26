import { BOOKS } from './catalog'
import { addDays, weekday } from './date'
import { branchOf } from './tree'
import type { GameState, Item } from './types'

/* The Progress grid: what was done on which day. It is worked out from the history,
   and holds only what was done, so a day or activity with nothing says nothing. */

export interface GridRow {
  name: string
  /** Dates it was done on. */
  dates: Set<string>
}

export interface GridGroup {
  id: string
  name: string
  rows: GridRow[]
}

export interface Grid {
  /** The Sunday each week starts on, oldest first. The last is this week. */
  weeks: string[]
  groups: GridGroup[]
  /** Whether anything was done before the first week here. */
  earlier: boolean
}

const GROUPS = [
  ...BOOKS.map((b) => ({ id: b.id, name: b.name })),
  { id: 'own', name: 'Other spells' },
  { id: 'cantrips', name: 'Cantrips' },
  { id: 'quests', name: 'Extras' },
  { id: 'rest', name: 'Rest' },
]

/** Everything done, once for each time, with the group and row it belongs in. A day of rest is marked like the rest of it. */
function done(state: GameState): { group: string; name: string; date: string }[] {
  const forSpell = (id: string, name: string, ward = false) => {
    const spell = state.spells.find((s) => s.id === id)
    if (spell?.ward ?? ward) return { group: 'ward', name: spell?.name ?? name }
    return { group: branchOf(spell?.catalogId ?? null)?.id ?? 'own', name: spell?.name ?? name }
  }
  // Each step of a campaign's plan is done once, so they share a row.
  const forItem = (i: Item) =>
    i.step ? { group: 'own', name: state.runs.find((r) => r.id === i.runId)?.name ?? 'Campaign' } : forSpell(i.spellId, i.name, i.ward)
  // One learned from a spell stays in that spell's row.
  const forCantrip = (id: string, name: string) =>
    state.spells.some((s) => s.id === id) ? forSpell(id, name) : { group: 'cantrips', name: state.writtenCantrips.find((c) => c.id === id)?.name ?? name }
  const questRow = (id?: string) => (id ? (state.quests.find((q) => q.id === id)?.name ?? 'Other quests') : 'Side quests')
  return Object.values(state.days).flatMap(({ date, items, cantrips, extras, rest }) => [
    ...items.filter((i) => i.done).map((i) => ({ ...forItem(i), date })),
    ...cantrips.filter((c) => c.done).map((c) => ({ ...forCantrip(c.cantripId, c.name), date })),
    // Each side quest is done once, so they share a row. A quest's tasks share the quest's.
    ...extras.map((x) => ({ ...(x.spellId ? forSpell(x.spellId, x.name) : { group: 'quests', name: questRow(x.questId) }), date })),
    // One chosen for tomorrow hasn't been taken yet.
    ...(rest && date <= state.today ? [{ group: 'rest', name: 'Rest days', date }] : []),
  ])
}

/** The last weeks up to today, as many as asked for. Weeks before the first thing done are left out. */
export function progressGrid(state: GameState, most: number): Grid {
  const all = done(state).sort((a, b) => a.date.localeCompare(b.date))
  const thisWeek = addDays(state.today, -weekday(state.today))
  const oldest = addDays(thisWeek, -7 * (most - 1))
  const first = all[0]?.date ?? state.today
  const weeks: string[] = []
  for (let week = thisWeek; week >= oldest && addDays(week, 6) >= first; week = addDays(week, -7)) weeks.unshift(week)

  const shown = all.filter((d) => d.date >= oldest)
  const groups = GROUPS.map(({ id, name }) => {
    const rows = new Map<string, GridRow>()
    for (const d of shown) {
      if (d.group !== id) continue
      const row = rows.get(d.name) ?? { name: d.name, dates: new Set<string>() }
      row.dates.add(d.date)
      rows.set(d.name, row)
    }
    return { id, name, rows: [...rows.values()].sort((a, b) => b.dates.size - a.dates.size || a.name.localeCompare(b.name)) }
  }).filter((g) => g.rows.length > 0)
  return { weeks, groups, earlier: first < oldest }
}
