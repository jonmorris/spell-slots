import { TIER_DAYS } from './config'

export interface CatalogEntry {
  id: string
  name: string
  /** What counts as finished. Left out where it would only repeat the name. */
  finish?: string
  /** Bounded template choices. The first is the default. */
  options?: string[]
  /** How many times a day a cantrip can be cast, until the player changes it. Once if left out. */
  limit?: number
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
  /** Open to everyone from the start. */
  spells: CatalogEntry[]
  /** The tiers above them, each earned by doing the one before it. */
  higher: HigherEntry[]
  /** Its spells are wards: held all day instead of cast. */
  ward?: boolean
}

/* The examples do the teaching. Each spell is something people already want to do,
   fits in one day and has a clear end: one drawer, not the whole house. */
export const BOOKS: Book[] = [
  {
    id: 'vitality',
    name: 'Vitality',
    spells: [
      { id: 'walk', name: 'Walk 10 minutes' },
      { id: 'early-night', name: 'Go to bed on time', finish: 'In bed when you meant to be' },
    ],
    higher: [
      { id: 'walk-20', name: 'Walk 20 minutes', needs: { spell: 'walk', times: TIER_DAYS[2] } },
      { id: 'walk-40', name: 'Walk 40 minutes', needs: { spell: 'walk-20', times: TIER_DAYS[3] } },
    ],
  },
  {
    id: 'strength',
    name: 'Strength',
    spells: [
      { id: 'lift', name: 'Do a beginner workout' },
      { id: 'pushups', name: 'Do push-ups against a wall' },
      { id: 'squats', name: 'Practice squats with no weight' },
      { id: 'rows', name: 'Practice rows with a light weight' },
      { id: 'workout', name: 'Go to the gym' },
    ],
    higher: [
      { id: 'lift-light', name: 'Do a full-body workout with light weights', needs: { spell: 'lift', times: TIER_DAYS[2] } },
      { id: 'lift-heavier', name: 'Do a lifting workout', needs: { spell: 'lift-light', times: TIER_DAYS[3] } },
      { id: 'pushups-bench', name: 'Do push-ups on a bench or counter', needs: { spell: 'pushups', times: TIER_DAYS[2] } },
      { id: 'pushups-floor', name: 'Do push-ups on the floor', needs: { spell: 'pushups-bench', times: TIER_DAYS[3] } },
      { id: 'squats-light', name: 'Squat holding a light weight', needs: { spell: 'squats', times: TIER_DAYS[2] } },
      { id: 'squats-heavier', name: 'Squat with a heavier weight', needs: { spell: 'squats-light', times: TIER_DAYS[3] } },
      { id: 'rows-heavier', name: 'Row with a heavier weight', needs: { spell: 'rows', times: TIER_DAYS[2] } },
      { id: 'pull-up', name: 'Work on a pull-up', needs: { spell: 'rows-heavier', times: TIER_DAYS[3] } },
    ],
  },
  {
    id: 'hearth',
    name: 'Hearth',
    spells: [
      { id: 'dinner', name: 'Cook dinner at home' },
      { id: 'laundry', name: 'Do one load of laundry', finish: 'One load washed and put away' },
      { id: 'bathroom', name: 'Clean the bathroom', finish: 'Sink, toilet and shower cleaned' },
      { id: 'bedding', name: 'Change the sheets' },
      { id: 'drawer', name: 'Clear out one drawer' },
      { id: 'bill', name: 'Pay a bill you’ve been putting off' },
    ],
    higher: [
      { id: 'dinner-new', name: 'Cook something you’ve never made', needs: { spell: 'dinner', times: TIER_DAYS[2] } },
      { id: 'dinner-friends', name: 'Cook dinner for friends', needs: { spell: 'dinner-new', times: TIER_DAYS[3] } },
      { id: 'closet', name: 'Clear out a closet', needs: { spell: 'drawer', times: TIER_DAYS[2] } },
      { id: 'room', name: 'Clear out a whole room', needs: { spell: 'closet', times: TIER_DAYS[3] } },
    ],
  },
  {
    id: 'knowledge',
    name: 'Knowledge',
    spells: [
      { id: 'read', name: 'Read 10 pages' },
      { id: 'language', name: 'Practice a language for 15 minutes' },
      { id: 'piano', name: 'Practice an instrument for 20 minutes' },
      { id: 'journal', name: 'Write one page in a journal' },
      { id: 'project', name: 'Spend an hour on a side project' },
    ],
    higher: [
      { id: 'read-20', name: 'Read 20 pages', needs: { spell: 'read', times: TIER_DAYS[2] } },
      { id: 'read-40', name: 'Read 40 pages', needs: { spell: 'read-20', times: TIER_DAYS[3] } },
      { id: 'language-30', name: 'Practice a language for 30 minutes', needs: { spell: 'language', times: TIER_DAYS[2] } },
      { id: 'language-talk', name: 'Have a conversation in a language you’re learning', needs: { spell: 'language-30', times: TIER_DAYS[3] } },
      { id: 'piano-40', name: 'Practice an instrument for 40 minutes', needs: { spell: 'piano', times: TIER_DAYS[2] } },
      { id: 'piano-perform', name: 'Play a piece for someone', needs: { spell: 'piano-40', times: TIER_DAYS[3] } },
      { id: 'project-2', name: 'Spend two hours on a side project', needs: { spell: 'project', times: TIER_DAYS[2] } },
    ],
  },
  {
    id: 'kinship',
    name: 'Kinship',
    spells: [
      { id: 'call-family', name: 'Call someone in your family' },
      { id: 'friend-plans', name: 'Make plans with a friend', finish: 'A day picked' },
    ],
    higher: [
      { id: 'friend-over', name: 'Have a friend over', needs: { spell: 'friend-plans', times: TIER_DAYS[2] } },
    ],
  },
  {
    // Drafts. A harder ward rules out more, never for longer, and none limits how much someone eats.
    id: 'ward',
    name: 'Wards',
    ward: true,
    spells: [
      { id: 'no-alcohol', name: 'No alcohol' },
      { id: 'no-sugar', name: 'No sugar' },
      { id: 'no-social', name: 'No social media' },
      { id: 'no-shopping', name: 'No online shopping' },
    ],
    higher: [
      { id: 'no-alcohol-out', name: 'No alcohol on a night out', needs: { spell: 'no-alcohol', times: TIER_DAYS[2] } },
      { id: 'no-social-video', name: 'No social media or videos', needs: { spell: 'no-social', times: TIER_DAYS[2] } },
      { id: 'no-screens', name: 'No screens for fun', needs: { spell: 'no-social-video', times: TIER_DAYS[3] } },
      { id: 'no-extras', name: 'No buying anything but essentials', needs: { spell: 'no-shopping', times: TIER_DAYS[2] } },
    ],
  },
]

/* Apart from the skill tree. The categories only sort the list to choose from. Each cantrip
   is small enough for any day, and its limit is a sensible most for one day, not a target. */
export const CANTRIP_GROUPS: { name: string; cantrips: CatalogEntry[] }[] = [
  {
    name: 'Health',
    cantrips: [
      { id: 'water', name: 'Drink a glass of water', limit: 8 },
      { id: 'fruit', name: 'Eat a fruit or vegetable', limit: 5 },
      { id: 'stretch', name: 'Stretch for five minutes', limit: 3 },
      { id: 'short-walk', name: 'Walk for five minutes', limit: 3 },
      { id: 'fresh-air', name: 'Step outside for some air', limit: 3 },
    ],
  },
  {
    name: 'Self-care',
    cantrips: [
      { id: 'floss', name: 'Floss', limit: 2 },
      { id: 'wash-face', name: 'Wash your face', limit: 2 },
      { id: 'sunscreen', name: 'Put on sunscreen', limit: 2 },
      { id: 'clothes-ready', name: 'Lay out tomorrow’s clothes' },
    ],
  },
  {
    name: 'Home',
    cantrips: [
      { id: 'bed', name: 'Make the bed' },
      { id: 'dishes', name: 'Do the dishes', finish: 'Sink empty', limit: 3 },
      { id: 'counters', name: 'Wipe the kitchen counters', limit: 3 },
      { id: 'tidy', name: 'Tidy up for five minutes', limit: 3 },
      { id: 'plants', name: 'Water the plants' },
    ],
  },
  {
    name: 'Mind',
    cantrips: [
      { id: 'read-page', name: 'Read one page', limit: 5 },
      { id: 'good-thing', name: 'Write down one good thing', finish: 'One line written', limit: 3 },
      { id: 'breathe', name: 'Breathe slowly for one minute', limit: 3 },
      { id: 'no-phone', name: 'Keep your phone out of bed', finish: 'Phone left out of reach for the night' },
    ],
  },
  {
    name: 'People',
    cantrips: [
      { id: 'text-friend', name: 'Text a friend', limit: 3 },
      { id: 'thank', name: 'Thank someone', limit: 3 },
    ],
  },
]

export const CANTRIPS = CANTRIP_GROUPS.flatMap((g) => g.cantrips)

/** No longer suggested, but still known to anyone who picked them. */
export const RETIRED_CANTRIPS: CatalogEntry[] = [
  { id: 'flashcards', name: 'Review flashcards', finish: 'Every card in the set reviewed', options: ['5 cards', '10 cards'], limit: 3 },
  { id: 'dishwasher', name: 'Empty the dishwasher', finish: 'Everything put away', limit: 2 },
]

export const SPELLS = BOOKS.flatMap((b) => b.spells)

/** Single lifts and wards are left out of the first-run list, which is for finding a first few things to do. */
const NOT_FIRST = ['pushups', 'squats', 'rows']
export const FIRST_SPELLS = BOOKS.filter((b) => !b.ward).flatMap((b) => b.spells).filter((s) => !NOT_FIRST.includes(s.id))
export const HIGHER = BOOKS.flatMap((b) => b.higher)

/** One from the lists above. The player's own are in the save, so look those up with `findCantrip`. */
export const cantripById = (id: string) => [...CANTRIPS, ...RETIRED_CANTRIPS].find((c) => c.id === id)
