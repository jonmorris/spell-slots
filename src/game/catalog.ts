import type { LadderId } from './config'

export interface CatalogEntry {
  id: string
  name: string
  /** What counts as finished. */
  finish: string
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
      { id: 'read-page', name: 'Read one page', finish: 'One page read' },
      { id: 'flashcards', name: 'Review flashcards', finish: 'Every card in the set reviewed', options: ['5 cards', '10 cards'] },
    ],
    spells: [
      { id: 'read', name: 'Read', finish: 'The chosen number of pages read', ladder: 'reading' },
      { id: 'lesson', name: 'Complete one lesson', finish: 'One lesson finished' },
      { id: 'piano', name: 'Practice piano for 20 minutes', finish: '20 minutes played' },
    ],
  },
  {
    id: 'hearth',
    name: 'Hearth',
    cantrips: [
      { id: 'bed', name: 'Make the bed', finish: 'Bed made' },
      { id: 'counters', name: 'Wipe the kitchen counters', finish: 'Counters wiped' },
      { id: 'dishwasher', name: 'Empty the dishwasher', finish: 'Everything put away' },
    ],
    spells: [
      { id: 'bedding', name: 'Change the bedding', finish: 'Fresh sheets on the bed' },
      { id: 'bathroom', name: 'Clean the bathroom', finish: 'Sink, toilet and shower cleaned' },
      { id: 'laundry', name: 'Do a load of laundry', finish: 'One load washed and put away' },
    ],
  },
  {
    id: 'vitality',
    name: 'Vitality',
    cantrips: [
      { id: 'stretch', name: 'Stretch for five minutes', finish: 'Five minutes stretched' },
      { id: 'short-walk', name: 'Walk for five minutes', finish: 'Five minutes walked' },
    ],
    spells: [
      { id: 'walk', name: 'Walk', finish: 'The chosen number of minutes walked', ladder: 'walking' },
      { id: 'workout', name: 'Complete a workout', finish: 'Workout finished' },
      { id: 'class', name: 'Attend a fitness class', finish: 'Class attended' },
    ],
  },
]

export const CANTRIPS = BOOKS.flatMap((b) => b.cantrips)
export const SPELLS = BOOKS.flatMap((b) => b.spells)

export const cantripById = (id: string) => CANTRIPS.find((c) => c.id === id)
