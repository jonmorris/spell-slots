import { BOOKS, type Book, type CatalogEntry } from './catalog'
import type { GameState } from './types'

/* Books opened with skill points. Points are worked out from the level, so only what
   was opened is stored. */

export interface PointBook extends Book {
  /** Skill points it takes to open. */
  points: number
  /** The starter book whose branch of the skill tree it is on. */
  branch: string
  /** The level it takes to open it. */
  level: number
  /** The tier its spells start at. */
  tier: number
}

export const POINT_BOOKS: PointBook[] = [
  {
    id: 'endurance',
    name: 'Endurance',
    branch: 'vitality',
    points: 1,
    level: 1,
    tier: 2,
    cantrips: [],
    spells: [
      { id: 'run', name: 'Run for 20 minutes' },
      { id: 'class', name: 'Take a fitness class' },
      { id: 'walk-new-route', name: 'Walk a route you haven’t tried' },
    ],
    higher: [],
  },
  {
    id: 'iron',
    name: 'Iron',
    branch: 'strength',
    points: 1,
    level: 1,
    tier: 2,
    cantrips: [],
    spells: [
      { id: 'deadlift', name: 'Practice deadlifts with a light weight' },
      { id: 'overhead-press', name: 'Practice overhead presses with a light weight' },
      { id: 'train-friend', name: 'Train with a friend' },
    ],
    higher: [],
  },
  {
    id: 'feasts',
    name: 'Feasts',
    branch: 'hearth',
    points: 1,
    level: 1,
    tier: 2,
    cantrips: [],
    spells: [
      { id: 'bake', name: 'Bake something from scratch' },
      { id: 'cook-ahead', name: 'Cook ahead for the week', finish: 'Meals in the fridge' },
      { id: 'market-meal', name: 'Shop at a market and cook what you find' },
    ],
    higher: [],
  },
  {
    id: 'making',
    name: 'Making',
    branch: 'knowledge',
    points: 1,
    level: 5,
    tier: 2,
    cantrips: [],
    spells: [
      { id: 'sketch', name: 'Sketch for 15 minutes' },
      { id: 'story-page', name: 'Write one page of a story' },
      { id: 'share-work', name: 'Show someone what you made' },
    ],
    higher: [],
  },
  {
    id: 'fellowship',
    name: 'Fellowship',
    branch: 'kinship',
    points: 1,
    level: 5,
    tier: 2,
    cantrips: [],
    spells: [
      { id: 'visit', name: 'Visit someone you miss' },
      { id: 'letter', name: 'Write a letter by hand' },
      { id: 'day-out', name: 'Plan a day out together', finish: 'A day and a place picked' },
    ],
    higher: [],
  },
  {
    id: 'quiet',
    name: 'Quiet',
    branch: 'ward',
    points: 1,
    level: 1,
    tier: 2,
    cantrips: [],
    spells: [
      { id: 'no-phone-early', name: 'No phone before breakfast' },
      { id: 'no-work-late', name: 'No work after dinner' },
      { id: 'no-news', name: 'No news' },
    ],
    higher: [],
  },
]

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
