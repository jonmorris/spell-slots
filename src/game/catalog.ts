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

/* The examples do the teaching. Each spell is something people already want to do,
   fits in one day and has a clear end: one drawer, not the whole house. */
export const BOOKS: Book[] = [
  {
    id: 'vitality',
    name: 'Vitality',
    cantrips: [
      { id: 'water', name: 'Drink a glass of water', finish: 'One glass drunk' },
      { id: 'stretch', name: 'Stretch for five minutes', finish: 'Five minutes stretched' },
      { id: 'short-walk', name: 'Walk for five minutes', finish: 'Five minutes walked' },
      { id: 'floss', name: 'Floss', finish: 'Teeth flossed' },
      { id: 'no-phone', name: 'Keep your phone out of bed', finish: 'Phone left out of reach for the night' },
    ],
    spells: [
      { id: 'walk', name: 'Walk 10 minutes', finish: '10 minutes walked' },
      { id: 'workout', name: 'Go to the gym', finish: 'One session finished' },
      { id: 'early-night', name: 'Go to bed on time', finish: 'In bed when you meant to be' },
    ],
  },
  {
    id: 'hearth',
    name: 'Hearth',
    cantrips: [
      { id: 'bed', name: 'Make the bed', finish: 'Bed made' },
      { id: 'dishes', name: 'Do the dishes', finish: 'Sink empty' },
    ],
    spells: [
      { id: 'dinner', name: 'Cook dinner at home', finish: 'One meal cooked' },
      { id: 'laundry', name: 'Do one load of laundry', finish: 'One load washed and put away' },
      { id: 'bathroom', name: 'Clean the bathroom', finish: 'Sink, toilet and shower cleaned' },
      { id: 'bedding', name: 'Change the sheets', finish: 'Fresh sheets on the bed' },
      { id: 'drawer', name: 'Clear out one drawer', finish: 'One drawer sorted' },
      { id: 'bill', name: 'Pay a bill you’ve been putting off', finish: 'One bill paid' },
    ],
  },
  {
    id: 'knowledge',
    name: 'Knowledge',
    cantrips: [
      { id: 'read-page', name: 'Read one page', finish: 'One page read' },
      { id: 'good-thing', name: 'Write down one good thing', finish: 'One line written' },
    ],
    spells: [
      { id: 'read', name: 'Read', finish: 'The chosen number of pages read', ladder: 'reading' },
      { id: 'language', name: 'Practice a language for 15 minutes', finish: '15 minutes practiced' },
      { id: 'piano', name: 'Practice an instrument for 20 minutes', finish: '20 minutes played' },
      { id: 'journal', name: 'Write one page in a journal', finish: 'One page written' },
      { id: 'project', name: 'Spend an hour on a side project', finish: 'One hour spent' },
    ],
  },
  {
    id: 'kinship',
    name: 'Kinship',
    cantrips: [{ id: 'text-friend', name: 'Text a friend', finish: 'One message sent' }],
    spells: [
      { id: 'call-family', name: 'Call someone in your family', finish: 'One call made' },
      { id: 'friend-plans', name: 'Make plans with a friend', finish: 'A day picked' },
    ],
  },
]

/** No longer suggested, but still known to anyone who picked them. */
export const RETIRED_CANTRIPS: CatalogEntry[] = [
  { id: 'flashcards', name: 'Review flashcards', finish: 'Every card in the set reviewed', options: ['5 cards', '10 cards'] },
  { id: 'counters', name: 'Wipe the kitchen counters', finish: 'Counters wiped' },
  { id: 'dishwasher', name: 'Empty the dishwasher', finish: 'Everything put away' },
]

export const CANTRIPS = BOOKS.flatMap((b) => b.cantrips)
export const SPELLS = BOOKS.flatMap((b) => b.spells)

export const cantripById = (id: string) => [...CANTRIPS, ...RETIRED_CANTRIPS].find((c) => c.id === id)
