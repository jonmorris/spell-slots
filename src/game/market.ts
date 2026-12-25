import { BOOKS, type Book, type CatalogEntry } from './catalog'
import type { GameState } from './types'

/* Books bought with gold. Gold is worked out from the history, so undoing a cast
   takes its gold back. Only what was bought is stored. */

export interface MarketBook extends Book {
  price: number
  /** The starter book whose branch of the skill tree it is on. */
  branch: string
  /** The level it takes to buy it. */
  level: number
  /** The tier its spells start at. */
  tier: number
}

/** What casting one spell gives. */
export const GOLD_PER_SPELL = 1

export const MARKET: MarketBook[] = [
  {
    id: 'endurance',
    name: 'Endurance',
    branch: 'vitality',
    price: 15,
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
    id: 'feasts',
    name: 'Feasts',
    branch: 'hearth',
    price: 15,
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
    price: 30,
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
    price: 30,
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

/** Gold left to spend. Below zero only when casts were undone after buying. */
export function goldBalance(state: GameState): number {
  const casts = Object.values(state.days).reduce((sum, day) => sum + day.items.filter((i) => i.done).length, 0)
  return casts * GOLD_PER_SPELL - state.bought.reduce((sum, b) => sum + b.price, 0)
}

export const canBuy = (state: GameState, book: MarketBook) =>
  !isBought(state, book.id) && state.level >= book.level && goldBalance(state) >= book.price

export function buyBook(state: GameState, bookId: string): GameState {
  const book = MARKET.find((b) => b.id === bookId)
  if (!book || !canBuy(state, book)) return state
  return { ...state, bought: [...state.bought, { bookId, price: book.price, on: state.today }] }
}

/** The starter books and every one bought. */
export const ownedBooks = (state: GameState): Book[] => [...BOOKS, ...MARKET.filter((b) => isBought(state, b.id))]

/** Spells that can be added without earning them first. */
export const openSpells = (state: GameState): CatalogEntry[] => ownedBooks(state).flatMap((b) => b.spells)
