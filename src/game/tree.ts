import { BOOKS, HIGHER, POINT_BOOKS, type Book, type CatalogEntry, type HigherEntry, type PointBook } from './catalog'
import { isBookOpen } from './books'
import { chainTo, daysTowards, isAdded, isEarned, nameBelow, putAway, tiersAbove, tierOf } from './tiers'
import type { GameState, Spell } from './types'

/* The skill tree: which spells lead to which, and what is open. It only arranges
   what the catalog, tiers and books already say, so nothing about it is stored. */

/** In the Spellbook, free to add, or not open yet. */
export type NodeStatus = 'added' | 'open' | 'locked'

export interface SpellNode {
  entry: CatalogEntry
  tier: number
  status: NodeStatus
  /** What opens a locked tier. Null for a spell in a book that isn't open. */
  needs: { spell: string; name: string; times: number; done: number } | null
}

export interface BookNode {
  book: PointBook
  open: boolean
  /** Each spell in the book, followed by the harder ones it leads to. */
  chains: SpellNode[][]
}

export interface Branch {
  book: Book
  /** Each starter spell, followed by the harder ones it leads to. */
  chains: SpellNode[][]
  books: BookNode[]
}

function node(state: GameState, entry: CatalogEntry, open: boolean, higher?: HigherEntry): SpellNode {
  const status = isAdded(state, entry.id) ? 'added' : open || putAway(state, entry.id) ? 'open' : 'locked'
  return {
    entry,
    tier: tierOf(entry.id),
    status,
    needs:
      status === 'locked' && higher
        ? { spell: higher.needs.spell, name: nameBelow(state, higher), times: higher.needs.times, done: daysTowards(state, higher) }
        : null,
  }
}

/** The branch a starter spell, a harder one or a book's spell grows on. Null for a spell the player wrote. */
export function branchOf(catalogId: string | null): Book | null {
  const root = catalogId && chainTo(catalogId)[0]
  const pointBook = POINT_BOOKS.find((m) => m.spells.some((s) => s.id === root))
  return BOOKS.find((b) => b.id === pointBook?.branch || b.spells.some((s) => s.id === root)) ?? null
}

export const isWard = (catalogId: string | null) => Boolean(branchOf(catalogId)?.ward)

/** Joins wards the player wrote to the ones on the tree with the same name, so their days count there. Each joins once. */
export function matchWards(spells: Spell[]): Spell[] {
  const used = new Set(spells.map((s) => s.catalogId))
  const wards = BOOKS.filter((b) => b.ward).flatMap((b) => b.spells)
  const join = (s: Spell): Spell => {
    const entry = s.ward && !s.catalogId ? wards.find((e) => e.name.toLowerCase() === s.name.trim().toLowerCase()) : undefined
    if (!entry || used.has(entry.id)) return s
    used.add(entry.id)
    return { ...s, catalogId: entry.id }
  }
  // One still in use goes first, so an archived copy never takes its place.
  const joined = new Map([...spells].sort((a, b) => Number(a.archived) - Number(b.archived)).map((s) => [s.id, join(s)]))
  return spells.map((s) => joined.get(s.id) ?? s)
}

/** A spell, followed by the tiers above it. */
const grown = (state: GameState, spell: CatalogEntry, open: boolean): SpellNode[] => [
  // One earned before it moved to a book stays open.
  node(state, spell, open || isEarned(state, spell.id)),
  ...tiersAbove(spell.id)
    .flatMap((id) => HIGHER.find((e) => e.id === id) ?? [])
    .map((entry) => node(state, entry, isEarned(state, entry.id), entry)),
]

export const skillTree = (state: GameState): Branch[] =>
  BOOKS.map((book) => ({
    book,
    chains: book.spells.map((spell) => grown(state, spell, true)),
    books: POINT_BOOKS.filter((m) => m.branch === book.id).map((m) => {
      const open = isBookOpen(state, m.id)
      return { book: m, open, chains: m.spells.map((s) => grown(state, s, open)) }
    }),
  }))
