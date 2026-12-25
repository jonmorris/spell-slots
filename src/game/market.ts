import { BOOKS, type Book, type CatalogEntry } from './catalog'
import type { GameState } from './types'

/* Books opened with skill points. Points are worked out from the level, so only what
   was opened is stored. */

export interface MarketBook extends Book {
  /** Skill points it takes to open. */
  points: number
  /** The starter book whose branch of the skill tree it is on. */
  branch: string
  /** The level it takes to buy it. */
  level: number
  /** The tier its spells start at. */
  tier: number
}

export const MARKET: MarketBook[] = [
  {
    id: 'endurance',
    name: 'Endurance',
    branch: 'vitality',
    points: 1,
    level: 1,
    tier: 2,
    cantrips: [],
    spells: [
      { id: 'run', name: 'Run for 20 minutes', finish: '20 minutes run' },
      { id: 'class', name: 'Take a fitness class', finish: 'One class finished' },
      { id: 'walk-new-route', name: 'Walk a route you haven’t tried', finish: 'Route walked' },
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
      { id: 'deadlift', name: 'Practice deadlifts with a light weight', finish: 'One session finished' },
      { id: 'overhead-press', name: 'Practice overhead presses with a light weight', finish: 'One session finished' },
      { id: 'train-friend', name: 'Train with a friend', finish: 'One session together' },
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
      { id: 'bake', name: 'Bake something from scratch', finish: 'One thing baked' },
      { id: 'cook-ahead', name: 'Cook ahead for the week', finish: 'Meals in the fridge' },
      { id: 'market-meal', name: 'Shop at a market and cook what you find', finish: 'One meal cooked' },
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
      { id: 'sketch', name: 'Sketch for 15 minutes', finish: '15 minutes drawn' },
      { id: 'story-page', name: 'Write one page of a story', finish: 'One page written' },
      { id: 'share-work', name: 'Show someone what you made', finish: 'One piece shown' },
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
      { id: 'visit', name: 'Visit someone you miss', finish: 'One visit' },
      { id: 'letter', name: 'Write a letter by hand', finish: 'One letter written' },
      { id: 'day-out', name: 'Plan a day out together', finish: 'A day and a place picked' },
    ],
    higher: [],
  },
]

export const isBought = (state: GameState, bookId: string) => state.bought.some((b) => b.bookId === bookId)

/** Skill points left to spend: one for each level gained. Never below zero, even if undoing a cast takes a level back. */
export const skillPoints = (state: GameState): number =>
  Math.max(0, state.level - 1 - state.bought.reduce((sum, b) => sum + (b.points ?? 0), 0))

/** False once every book is open, when there is nothing to spend a point on. */
export const booksLeft = (state: GameState): boolean => MARKET.some((b) => !isBought(state, b.id))

export const canBuy = (state: GameState, book: MarketBook) =>
  !isBought(state, book.id) && state.level >= book.level && skillPoints(state) >= book.points

export function buyBook(state: GameState, bookId: string): GameState {
  const book = MARKET.find((b) => b.id === bookId)
  if (!book || !canBuy(state, book)) return state
  return { ...state, bought: [...state.bought, { bookId, price: 0, points: book.points, on: state.today }] }
}

/** The starter books and every one opened. */
export const ownedBooks = (state: GameState): Book[] => [...BOOKS, ...MARKET.filter((b) => isBought(state, b.id))]

/** Spells that can be added without earning them first. */
export const openSpells = (state: GameState): CatalogEntry[] => ownedBooks(state).flatMap((b) => b.spells)
