import { BOOKS, HIGHER, type Book, type CatalogEntry, type HigherEntry } from './catalog'
import { isBought, MARKET, type MarketBook } from './market'
import { daysTowards, isAdded, isEarned, nameBelow, putAway, tiersAbove, tierOf } from './tiers'
import type { GameState } from './types'

/* The skill tree: which spells lead to which, and what is open. It only arranges
   what the catalog, tiers and market already say, so nothing about it is stored. */

/** In the Spellbook, free to add, or not open yet. */
export type NodeStatus = 'added' | 'open' | 'locked'

export interface SpellNode {
  entry: CatalogEntry
  tier: number
  status: NodeStatus
  /** What opens a locked tier. Null for a spell in a book that isn't bought. */
  needs: { spell: string; name: string; times: number; done: number } | null
}

export interface BookNode {
  book: MarketBook
  bought: boolean
  spells: SpellNode[]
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
  const root = HIGHER.reduceRight((id, e) => (e.id === id ? e.needs.spell : id), catalogId)
  const market = MARKET.find((m) => m.spells.some((s) => s.id === root))
  return BOOKS.find((b) => b.id === market?.branch || b.spells.some((s) => s.id === root)) ?? null
}

export const skillTree = (state: GameState): Branch[] =>
  BOOKS.map((book) => ({
    book,
    chains: book.spells.map((spell) => [
      node(state, spell, true),
      ...tiersAbove(spell.id)
        .flatMap((id) => HIGHER.find((e) => e.id === id) ?? [])
        .map((entry) => node(state, entry, isEarned(state, entry.id), entry)),
    ]),
    books: MARKET.filter((m) => m.branch === book.id).map((m) => {
      const bought = isBought(state, m.id)
      return { book: m, bought, spells: m.spells.map((s) => node(state, s, bought)) }
    }),
  }))
