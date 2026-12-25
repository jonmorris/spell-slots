import type { LadderId } from './config'

export interface CatalogEntry {
  id: string
  name: string
  /** What counts as finished. */
  finish: string
  cadence: 'daily' | 'weekly' | 'as needed'
  ladder?: LadderId
  /** Bounded template choices. The first is the default. */
  options?: string[]
}

export interface Book {
  id: string
  name: string
  cantrips: CatalogEntry[]
  spells: CatalogEntry[]
}

export const BOOKS: Book[] = [
  {
    id: 'knowledge',
    name: 'Knowledge',
    cantrips: [
      { id: 'read-page', name: 'Read one page', finish: 'One page read', cadence: 'daily' },
      { id: 'flashcards', name: 'Review flashcards', finish: 'Every card in the set reviewed', cadence: 'daily', options: ['5 cards', '10 cards'] },
    ],
    spells: [
      { id: 'read', name: 'Read', finish: 'The chosen number of pages read', cadence: 'daily', ladder: 'reading' },
      { id: 'lesson', name: 'Complete one lesson', finish: 'One lesson finished', cadence: 'weekly' },
      { id: 'piano', name: 'Practice piano for 20 minutes', finish: '20 minutes played', cadence: 'daily' },
    ],
  },
  {
    id: 'hearth',
    name: 'Hearth',
    cantrips: [
      { id: 'bed', name: 'Make the bed', finish: 'Bed made', cadence: 'daily' },
      { id: 'counters', name: 'Wipe the kitchen counters', finish: 'Counters wiped', cadence: 'daily' },
      { id: 'dishwasher', name: 'Empty the dishwasher', finish: 'Everything put away', cadence: 'daily' },
    ],
    spells: [
      { id: 'bedding', name: 'Change the bedding', finish: 'Fresh sheets on the bed', cadence: 'weekly' },
      { id: 'bathroom', name: 'Clean the bathroom', finish: 'Sink, toilet and shower cleaned', cadence: 'weekly' },
      { id: 'laundry', name: 'Do a load of laundry', finish: 'One load washed and put away', cadence: 'weekly' },
    ],
  },
  {
    id: 'vitality',
    name: 'Vitality',
    cantrips: [
      { id: 'stretch', name: 'Stretch for five minutes', finish: 'Five minutes stretched', cadence: 'daily' },
      { id: 'short-walk', name: 'Walk for five minutes', finish: 'Five minutes walked', cadence: 'daily' },
    ],
    spells: [
      { id: 'walk', name: 'Walk', finish: 'The chosen number of minutes walked', cadence: 'daily', ladder: 'walking' },
      { id: 'workout', name: 'Complete a workout', finish: 'Workout finished', cadence: 'weekly' },
      { id: 'class', name: 'Attend a fitness class', finish: 'Class attended', cadence: 'weekly' },
    ],
  },
]

export const CANTRIPS = BOOKS.flatMap((b) => b.cantrips)
export const SPELLS = BOOKS.flatMap((b) => b.spells)

export const cantripById = (id: string) => CANTRIPS.find((c) => c.id === id)
