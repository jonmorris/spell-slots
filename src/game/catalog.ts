import { TIER_DAYS } from './config'

export interface CatalogEntry {
  id: string
  name: string
  /** What counts as finished. */
  finish: string
  /** Bounded template choices. The first is the default. */
  options?: string[]
}

/** A spell that has to be earned. `needs` is the only place that says how. */
export interface HigherEntry extends CatalogEntry {
  needs: {
    /** Catalog id of the spell a tier below. */
    spell: string
    /** Days it has to be done on. */
    times: number
  }
}

export interface Book {
  id: string
  name: string
  cantrips: CatalogEntry[]
  /** Open to everyone from the start. */
  spells: CatalogEntry[]
  /** The tiers above them, each earned by doing the one before it. */
  higher: HigherEntry[]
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
      { id: 'early-night', name: 'Go to bed on time', finish: 'In bed when you meant to be' },
    ],
    higher: [
      { id: 'walk-20', name: 'Walk 20 minutes', finish: '20 minutes walked', needs: { spell: 'walk', times: TIER_DAYS[2] } },
      { id: 'walk-40', name: 'Walk 40 minutes', finish: '40 minutes walked', needs: { spell: 'walk-20', times: TIER_DAYS[3] } },
    ],
  },
  {
    id: 'strength',
    name: 'Strength',
    cantrips: [],
    spells: [
      { id: 'lift', name: 'Do a 10-minute beginner workout', finish: '10 minutes done' },
      { id: 'pushups', name: 'Do push-ups against a wall', finish: 'One session finished' },
      { id: 'squats', name: 'Practice squats with no weight', finish: 'One session finished' },
      { id: 'rows', name: 'Practice rows with a light weight', finish: 'One session finished' },
      { id: 'workout', name: 'Go to the gym', finish: 'One session finished' },
    ],
    higher: [
      { id: 'lift-light', name: 'Do a full-body workout with light weights', finish: 'One workout finished', needs: { spell: 'lift', times: TIER_DAYS[2] } },
      { id: 'lift-heavier', name: 'Do a full-body workout with one lift a little heavier', finish: 'One workout finished', needs: { spell: 'lift-light', times: TIER_DAYS[3] } },
      { id: 'pushups-bench', name: 'Do push-ups on a bench or counter', finish: 'One session finished', needs: { spell: 'pushups', times: TIER_DAYS[2] } },
      { id: 'pushups-floor', name: 'Do push-ups on the floor', finish: 'One session finished', needs: { spell: 'pushups-bench', times: TIER_DAYS[3] } },
      { id: 'squats-light', name: 'Squat holding a light weight', finish: 'One session finished', needs: { spell: 'squats', times: TIER_DAYS[2] } },
      { id: 'squats-heavier', name: 'Squat with a heavier weight', finish: 'One session finished', needs: { spell: 'squats-light', times: TIER_DAYS[3] } },
      { id: 'rows-heavier', name: 'Row with a heavier weight', finish: 'One session finished', needs: { spell: 'rows', times: TIER_DAYS[2] } },
      { id: 'pull-up', name: 'Work on a pull-up', finish: 'One session finished', needs: { spell: 'rows-heavier', times: TIER_DAYS[3] } },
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
    higher: [
      { id: 'dinner-new', name: 'Cook something you’ve never made', finish: 'One new dish cooked', needs: { spell: 'dinner', times: TIER_DAYS[2] } },
      { id: 'dinner-friends', name: 'Cook dinner for friends', finish: 'One meal shared', needs: { spell: 'dinner-new', times: TIER_DAYS[3] } },
      { id: 'closet', name: 'Clear out a closet', finish: 'One closet sorted', needs: { spell: 'drawer', times: TIER_DAYS[2] } },
      { id: 'room', name: 'Clear out a whole room', finish: 'One room sorted', needs: { spell: 'closet', times: TIER_DAYS[3] } },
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
      { id: 'read', name: 'Read 10 pages', finish: '10 pages read' },
      { id: 'language', name: 'Practice a language for 15 minutes', finish: '15 minutes practiced' },
      { id: 'piano', name: 'Practice an instrument for 20 minutes', finish: '20 minutes played' },
      { id: 'journal', name: 'Write one page in a journal', finish: 'One page written' },
      { id: 'project', name: 'Spend an hour on a side project', finish: 'One hour spent' },
    ],
    higher: [
      { id: 'read-20', name: 'Read 20 pages', finish: '20 pages read', needs: { spell: 'read', times: TIER_DAYS[2] } },
      { id: 'read-40', name: 'Read 40 pages', finish: '40 pages read', needs: { spell: 'read-20', times: TIER_DAYS[3] } },
      { id: 'language-30', name: 'Practice a language for 30 minutes', finish: '30 minutes practiced', needs: { spell: 'language', times: TIER_DAYS[2] } },
      { id: 'language-talk', name: 'Have a conversation in a language you’re learning', finish: 'One conversation had', needs: { spell: 'language-30', times: TIER_DAYS[3] } },
      { id: 'piano-40', name: 'Practice an instrument for 40 minutes', finish: '40 minutes played', needs: { spell: 'piano', times: TIER_DAYS[2] } },
      { id: 'piano-perform', name: 'Play a piece for someone', finish: 'One piece played', needs: { spell: 'piano-40', times: TIER_DAYS[3] } },
      { id: 'project-2', name: 'Spend two hours on a side project', finish: 'Two hours spent', needs: { spell: 'project', times: TIER_DAYS[2] } },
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
    higher: [
      { id: 'friend-over', name: 'Have a friend over', finish: 'One visit', needs: { spell: 'friend-plans', times: TIER_DAYS[2] } },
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

/** Single lifts are left out of the first-run list, which is for finding a first few things to do. */
const NOT_FIRST = ['pushups', 'squats', 'rows']
export const FIRST_SPELLS = SPELLS.filter((s) => !NOT_FIRST.includes(s.id))
export const HIGHER = BOOKS.flatMap((b) => b.higher)

export const cantripById = (id: string) => [...CANTRIPS, ...RETIRED_CANTRIPS].find((c) => c.id === id)
