import { HIGHER, POINT_BOOKS, TREE, type HigherEntry } from './catalog'
import { openSpells } from './books'
import { practiceDates } from './practice'
import type { GameState, Spell } from './types'

/* Tiers of the spells on the skill tree. Each is a spell of its own, earned by doing the one
   below it. What it takes is in the catalog, and only `reached` and `paidTier` read it. */

/** The tiers above a spell, lowest first. */
export const tiersAbove = (catalogId: string): string[] =>
  HIGHER.filter((e) => e.needs.spell === catalogId).flatMap((e) => [e.id, ...tiersAbove(e.id)])

/** 1 for a starter spell, and one more for each tier it took to earn. Spells in a book opened with points start higher. */
export function tierOf(catalogId: string): number {
  const entry = HIGHER.find((e) => e.id === catalogId)
  if (entry) return tierOf(entry.needs.spell) + 1
  return POINT_BOOKS.find((b) => b.spells.some((s) => s.id === catalogId))?.tier ?? 1
}

/** The spells a tier grows from, easiest first, and the tier itself. */
export function chainTo(catalogId: string): string[] {
  const below = HIGHER.find((e) => e.id === catalogId)?.needs.spell
  return below ? [...chainTo(below), catalogId] : [catalogId]
}

const copiesOf = (state: GameState, ids: string[]) =>
  state.spells.filter((s) => s.catalogId !== null && ids.includes(s.catalogId))

const datesFor = (state: GameState, spells: Spell[]) =>
  [...new Set(spells.flatMap((s) => practiceDates(state, s.id)))].sort()

/** Dates a spell was done on, itself or at a higher tier. */
export function datesWithHigher(state: GameState, id: string): string[] {
  const spell = state.spells.find((s) => s.id === id)
  if (!spell?.catalogId) return practiceDates(state, id)
  return datesFor(state, [spell, ...copiesOf(state, tiersAbove(spell.catalogId))])
}

/** Days done towards a tier: the spell below it, or anything above that. */
export const daysTowards = (state: GameState, entry: HigherEntry): number =>
  datesFor(state, copiesOf(state, [entry.needs.spell, ...tiersAbove(entry.needs.spell)])).length

const reached = (state: GameState, entry: HigherEntry) => daysTowards(state, entry) >= entry.needs.times

/** Earned by practice, not by saying they could already do it. */
export const isPracticed = (state: GameState, catalogId: string) => state.earned.some((e) => e.catalogId === catalogId && !e.said)

export const isEarned = (state: GameState, catalogId: string) => state.earned.some((e) => e.catalogId === catalogId)

/** Whether someone can open a tier by saying they can already do it. A book has to be open first. */
export const canSayReady = (state: GameState, catalogId: string) =>
  HIGHER.some((e) => e.id === catalogId) && !isEarned(state, catalogId) && openSpells(state).some((s) => s.id === chainTo(catalogId)[0])

/** Opens a tier someone says they can already do, and any they skipped on the way to it. */
export function sayReady(state: GameState, catalogId: string): GameState {
  if (!canSayReady(state, catalogId)) return state
  const climbed = chainTo(catalogId).slice(1)
  const opened = climbed.filter((id) => !isEarned(state, id)).map((id) => ({ catalogId: id, on: state.today, answered: true, said: true }))
  // An easier one still waiting to be offered isn't any more.
  return { ...state, earned: [...state.earned.map((e) => (climbed.includes(e.catalogId) ? { ...e, answered: true } : e)), ...opened] }
}

/**
 * The tier a spell on the tree pays for. One opened by saying so pays more as it is practiced,
 * after as many days as it takes to climb there. Otherwise saying so would be worth more than doing it.
 */
export function paidTier(state: GameState, catalogId: string): number {
  const tier = tierOf(catalogId)
  const chain = chainTo(catalogId)
  if (!state.earned.some((e) => e.said && chain.includes(e.catalogId))) return tier
  const days = datesFor(state, copiesOf(state, [chain[0], ...tiersAbove(chain[0])])).filter((d) => d < state.today).length
  let paid = tierOf(chain[0])
  let climb = 0
  for (const id of chain.slice(1)) {
    climb += HIGHER.find((e) => e.id === id)!.needs.times
    if (days >= climb) paid++
  }
  return paid
}

export const isAdded = (state: GameState, catalogId: string) =>
  state.spells.some((s) => s.catalogId === catalogId && !s.archived)

/** The copy that was archived last, which adding the spell again brings back. */
export const putAway = (state: GameState, catalogId: string): Spell | undefined =>
  state.spells.filter((s) => s.catalogId === catalogId && s.archived).sort((a, b) => b.createdAt - a.createdAt)[0]

/** What the spell below a tier is called, in the player's own words if they changed it. */
export const nameBelow = (state: GameState, entry: HigherEntry): string =>
  (copiesOf(state, [entry.needs.spell])[0] ?? TREE.find((e) => e.id === entry.needs.spell))?.name ?? ''

/** Records tiers as they are earned. Only undoing the cast that earned one today takes it back. */
export function settleTiers(state: GameState): GameState {
  const kept = state.earned.filter((earned) => {
    const entry = HIGHER.find((e) => e.id === earned.catalogId)
    if (!entry || earned.said || earned.on < state.today || reached(state, entry)) return true
    // Deleting the spell below is tidying up, not undoing.
    return copiesOf(state, [entry.needs.spell]).length === 0
  })
  const added = HIGHER.filter((e) => !isEarned(state, e.id) && reached(state, e)).map((e) => ({
    catalogId: e.id,
    on: state.today,
    answered: false,
  }))
  return added.length === 0 && kept.length === state.earned.length ? state : { ...state, earned: [...kept, ...added] }
}

/** An earned tier the player hasn't been asked about yet. One at a time. One they took out themselves isn't offered. */
export function offeredTier(state: GameState): HigherEntry | null {
  // Nor is one easier than a spell they already have.
  const next = state.earned.find(
    (e) => !e.answered && HIGHER.some((h) => h.id === e.catalogId) && copiesOf(state, [e.catalogId, ...tiersAbove(e.catalogId)]).length === 0,
  )
  return HIGHER.find((e) => e.id === next?.catalogId) ?? null
}

/** Earned, but not in the Spellbook. */
export const tiersToAdd = (state: GameState) => TREE.filter((e) => isEarned(state, e.id) && !isAdded(state, e.id))

export const answerTier = (state: GameState, catalogId: string): GameState =>
  isEarned(state, catalogId)
    ? { ...state, earned: state.earned.map((e) => (e.catalogId === catalogId ? { ...e, answered: true } : e)) }
    : state

/** Joins a starter spell to the tier its name already says, such as a walk that was renamed to 20 minutes. */
export function matchTier(spell: Spell): Spell {
  const tier = HIGHER.find((e) => e.name === spell.name)
  return tier && spell.catalogId && tiersAbove(spell.catalogId).includes(tier.id) ? { ...spell, catalogId: tier.id } : spell
}
