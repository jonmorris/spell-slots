import { BOOKS, POINT_BOOKS, type Book, type CatalogEntry, type PointBook } from './catalog'
import type { GameState } from './types'

/* Books opened with skill points. Points are worked out from the level, so only what
   was opened is stored. */

export const isBookOpen = (state: GameState, bookId: string) => state.bought.some((b) => b.bookId === bookId)

/** Skill points left to spend: one for each level gained. Never below zero, even if undoing a cast takes a level back. */
export const skillPoints = (state: GameState): number =>
  Math.max(0, state.level - 1 - state.bought.reduce((sum, b) => sum + (b.points ?? 0), 0))

/** False once every book is open, when there is nothing to spend a point on. */
export const booksLeft = (state: GameState): boolean => POINT_BOOKS.some((b) => !isBookOpen(state, b.id))

export const canOpen = (state: GameState, book: PointBook) =>
  !isBookOpen(state, book.id) && state.level >= book.level && skillPoints(state) >= book.points

export function openBook(state: GameState, bookId: string): GameState {
  const book = POINT_BOOKS.find((b) => b.id === bookId)
  if (!book || !canOpen(state, book)) return state
  return { ...state, bought: [...state.bought, { bookId, price: 0, points: book.points, on: state.today }] }
}

/** The starter books and every one opened. */
export const ownedBooks = (state: GameState): Book[] => [...BOOKS, ...POINT_BOOKS.filter((b) => isBookOpen(state, b.id))]

/** Spells that can be added without earning them first. */
export const openSpells = (state: GameState): CatalogEntry[] => ownedBooks(state).flatMap((b) => b.spells)
