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

/** Spells in a row, easiest first. Each one after the first is earned by doing the one before it. */
function grow(tier: number, chains: CatalogEntry[][]): Pick<Book, 'spells' | 'higher'> {
  return {
    spells: chains.map(([first]) => first),
    higher: chains.flatMap(([first, ...rest]) =>
      rest.map((entry, i) => ({ ...entry, needs: { spell: [first, ...rest][i].id, times: TIER_DAYS[(tier + i + 1) as 2 | 3] } }))),
  }
}

/* The examples do the teaching. Each spell is something people already want to do,
   fits in one day and has a clear end: one drawer, not the whole house. A second step has
   to be something people could do on ten days, or nobody would reach the third. */
export const BOOKS: Book[] = [
  {
    id: 'vitality',
    name: 'Vitality',
    ...grow(1, [
      [{ id: 'walk', name: 'Walk 10 minutes' }, { id: 'walk-20', name: 'Walk 20 minutes' }, { id: 'walk-40', name: 'Walk 40 minutes' }],
      [{ id: 'early-night', name: 'Go to bed on time', finish: 'In bed when you meant to be' }],
      // Follows Couch to 5K, whose first 20 minute run comes after 14 easier ones.
      [
        { id: 'run-1', name: 'Run 1 minute at a time, with walks between' },
        { id: 'run-5', name: 'Run 5 minutes at a time, with walks between' },
        { id: 'run', name: 'Run for 20 minutes' },
      ],
      [{ id: 'stretch-10', name: 'Stretch for 10 minutes' }, { id: 'yoga', name: 'Follow a yoga video' }, { id: 'yoga-class', name: 'Go to a yoga class' }],
      [{ id: 'bike', name: 'Ride a bike for 15 minutes' }, { id: 'bike-30', name: 'Ride a bike for 30 minutes' }, { id: 'bike-60', name: 'Ride a bike for an hour' }],
      [{ id: 'swim', name: 'Go for a swim' }],
      [{ id: 'vegetables', name: 'Eat vegetables with lunch and dinner' }],
    ]),
  },
  {
    id: 'strength',
    name: 'Strength',
    ...grow(1, [
      [{ id: 'lift', name: 'Do a beginner workout' }, { id: 'lift-light', name: 'Do a full-body workout with light weights' }, { id: 'lift-heavier', name: 'Do a lifting workout' }],
      [{ id: 'pushups', name: 'Do push-ups against a wall' }, { id: 'pushups-bench', name: 'Do push-ups on a bench or counter' }, { id: 'pushups-floor', name: 'Do push-ups on the floor' }],
      [{ id: 'squats', name: 'Practice squats with no weight' }, { id: 'squats-light', name: 'Squat holding a light weight' }, { id: 'squats-heavier', name: 'Squat with a heavier weight' }],
      [{ id: 'rows', name: 'Practice rows with a light weight' }, { id: 'rows-heavier', name: 'Row with a heavier weight' }, { id: 'pull-up', name: 'Work on a pull-up' }],
      [{ id: 'planks', name: 'Practice planks on your knees' }, { id: 'planks-toes', name: 'Practice planks on your toes' }, { id: 'planks-side', name: 'Practice side planks' }],
      [{ id: 'lunges', name: 'Practice lunges holding on to something' }, { id: 'lunges-free', name: 'Do lunges with no support' }, { id: 'lunges-weights', name: 'Do lunges holding weights' }],
      [{ id: 'workout', name: 'Go to the gym' }],
    ]),
  },
  {
    id: 'hearth',
    name: 'Hearth',
    ...grow(1, [
      [{ id: 'dinner', name: 'Cook dinner at home' }, { id: 'dinner-new', name: 'Cook something you’ve never made' }, { id: 'dinner-friends', name: 'Cook dinner for friends' }],
      [{ id: 'all-dishes', name: 'Do the dishes', finish: 'Sink empty' }],
      [{ id: 'laundry', name: 'Do one load of laundry', finish: 'One load washed and put away' }],
      [{ id: 'bathroom', name: 'Clean the bathroom', finish: 'Sink, toilet and shower cleaned' }],
      [{ id: 'bedding', name: 'Change the sheets' }],
      [{ id: 'vacuum', name: 'Vacuum one room' }, { id: 'vacuum-all', name: 'Vacuum the whole home' }, { id: 'vacuum-mop', name: 'Vacuum and mop the whole home' }],
      [{ id: 'dust', name: 'Dust one room' }, { id: 'dust-all', name: 'Dust the whole home' }],
      [{ id: 'drawer', name: 'Clear out one drawer' }, { id: 'closet', name: 'Clear out a closet' }],
      [{ id: 'fridge', name: 'Clean out the fridge' }],
      [{ id: 'groceries', name: 'Shop for the week’s groceries' }],
    ]),
  },
  {
    id: 'knowledge',
    name: 'Knowledge',
    ...grow(1, [
      [{ id: 'read', name: 'Read 10 pages' }, { id: 'read-20', name: 'Read 20 pages' }, { id: 'read-40', name: 'Read 40 pages' }],
      [{ id: 'language', name: 'Practice a language for 15 minutes' }, { id: 'language-30', name: 'Practice a language for 30 minutes' }, { id: 'language-talk', name: 'Have a conversation in a language you’re learning' }],
      [{ id: 'study', name: 'Study for 30 minutes' }, { id: 'study-60', name: 'Study for an hour' }, { id: 'study-120', name: 'Study for two hours' }],
      [{ id: 'course', name: 'Do one lesson of a course' }, { id: 'course-notes', name: 'Do a lesson and write notes on it' }],
      [{ id: 'documentary', name: 'Watch a documentary' }],
    ]),
  },
  {
    id: 'craft',
    name: 'Craft',
    ...grow(1, [
      [{ id: 'piano', name: 'Practice an instrument for 20 minutes' }, { id: 'piano-40', name: 'Practice an instrument for 40 minutes' }, { id: 'piano-perform', name: 'Play a piece for someone' }],
      [{ id: 'project', name: 'Spend an hour on a side project' }, { id: 'project-2', name: 'Spend two hours on a side project' }],
      [{ id: 'draw', name: 'Draw for 10 minutes' }, { id: 'draw-30', name: 'Draw for 30 minutes' }, { id: 'draw-finish', name: 'Finish a drawing' }],
      [{ id: 'sew', name: 'Sew or knit for 20 minutes' }, { id: 'sew-40', name: 'Sew or knit for 40 minutes' }, { id: 'sew-finish', name: 'Finish something you’re sewing or knitting' }],
      [{ id: 'garden', name: 'Garden for 20 minutes' }, { id: 'garden-60', name: 'Garden for an hour' }],
      [{ id: 'repair', name: 'Repair something that’s broken' }],
    ]),
  },
  {
    id: 'calm',
    name: 'Calm',
    ...grow(1, [
      [{ id: 'meditate', name: 'Meditate for 5 minutes' }, { id: 'meditate-10', name: 'Meditate for 10 minutes' }, { id: 'meditate-20', name: 'Meditate for 20 minutes' }],
      [{ id: 'journal', name: 'Write one page in a journal' }],
      [{ id: 'lunch-break', name: 'Take a lunch break away from your desk' }],
      [{ id: 'bath', name: 'Take a bath' }],
      [{ id: 'music', name: 'Listen to music and do nothing else for 20 minutes' }],
    ]),
  },
  {
    id: 'kinship',
    name: 'Kinship',
    ...grow(1, [
      [{ id: 'call-family', name: 'Call someone in your family' }],
      [{ id: 'friend-plans', name: 'Make plans with a friend', finish: 'A day picked' }, { id: 'friend-over', name: 'Have a friend over' }],
      [{ id: 'call-friend', name: 'Call a friend to catch up' }],
      [{ id: 'meal-together', name: 'Eat a meal together with no phones' }],
      [{ id: 'game', name: 'Play a game with someone' }, { id: 'game-night', name: 'Host a game night' }],
      [{ id: 'talk-new', name: 'Talk to someone new' }, { id: 'meetup', name: 'Go to a club or a meetup' }],
      [{ id: 'chore-for', name: 'Do a chore for someone else' }],
      [{ id: 'date', name: 'Go on a date' }],
    ]),
  },
  {
    id: 'ledger',
    name: 'Ledger',
    ...grow(1, [
      [{ id: 'bill', name: 'Pay a bill you’ve been putting off' }],
      [{ id: 'spending', name: 'Check what you spent this week' }, { id: 'spending-plan', name: 'Plan next week’s spending' }],
      [{ id: 'paper', name: 'Sort one pile of paper' }, { id: 'paper-drawer', name: 'Sort a whole drawer of paper' }],
      [{ id: 'email', name: 'Answer emails for 20 minutes' }, { id: 'inbox', name: 'Empty your inbox' }],
      [{ id: 'appointment', name: 'Make an appointment you’ve been putting off' }],
      [{ id: 'savings', name: 'Put money into savings' }],
      [{ id: 'plan-week', name: 'Plan your week' }],
    ]),
  },
  {
    // A harder ward rules out more, never for longer, and none limits how much someone eats.
    id: 'ward',
    name: 'Wards',
    ward: true,
    ...grow(1, [
      [{ id: 'no-alcohol', name: 'No alcohol' }, { id: 'no-alcohol-out', name: 'No alcohol on a night out' }],
      [{ id: 'no-sugar', name: 'No sugar' }],
      [{ id: 'no-social', name: 'No social media' }, { id: 'no-social-video', name: 'No social media or videos' }, { id: 'no-screens', name: 'No screens for fun' }],
      [{ id: 'no-shopping', name: 'No online shopping' }, { id: 'no-extras', name: 'No buying anything but essentials' }],
      [{ id: 'no-smoking', name: 'No smoking or vaping' }],
      [{ id: 'no-late-caffeine', name: 'No caffeine after lunch' }, { id: 'no-caffeine', name: 'No caffeine' }],
      [{ id: 'no-takeout', name: 'No takeout' }],
      [{ id: 'no-snooze', name: 'No snoozing the alarm' }],
    ]),
  },
]

/** A book opened with a skill point. */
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

/* Two for each branch: one whose spells start at tier 2, and a later one at tier 3. There are
   more than a player has points for until level 19, so there is always one to choose. */
export const POINT_BOOKS: PointBook[] = [
  {
    id: 'endurance', name: 'Endurance', branch: 'vitality', points: 1, level: 1, tier: 2,
    ...grow(2, [
      [{ id: 'class', name: 'Take a fitness class' }],
      [{ id: 'walk-new-route', name: 'Walk a route you haven’t tried' }],
      [{ id: 'laps', name: 'Swim laps for 20 minutes' }, { id: 'laps-40', name: 'Swim laps for 40 minutes' }],
    ]),
  },
  {
    id: 'outdoors', name: 'Outdoors', branch: 'vitality', points: 1, level: 8, tier: 3,
    ...grow(3, [
      [{ id: 'hike', name: 'Go for a hike' }],
      [{ id: 'run-30', name: 'Run for 30 minutes' }],
      [{ id: 'run-5k', name: 'Run 5K' }],
      [{ id: 'day-outdoors', name: 'Spend a whole day outdoors' }],
    ]),
  },
  {
    id: 'iron', name: 'Iron', branch: 'strength', points: 1, level: 1, tier: 2,
    ...grow(2, [
      [{ id: 'deadlift', name: 'Practice deadlifts with a light weight' }, { id: 'deadlift-heavier', name: 'Deadlift a heavier weight' }],
      [{ id: 'overhead-press', name: 'Practice overhead presses with a light weight' }, { id: 'overhead-press-heavier', name: 'Press a heavier weight overhead' }],
      [{ id: 'train-friend', name: 'Train with a friend' }],
    ]),
  },
  {
    id: 'mettle', name: 'Mettle', branch: 'strength', points: 1, level: 11, tier: 3,
    ...grow(3, [
      [{ id: 'pushups-raised', name: 'Do push-ups with your feet raised' }],
      [{ id: 'pull-up-full', name: 'Do a pull-up with no help' }],
      [{ id: 'new-lift', name: 'Try a lift you’ve never done' }],
      [{ id: 'form-check', name: 'Get a trainer to check your form' }],
    ]),
  },
  {
    id: 'feasts', name: 'Feasts', branch: 'hearth', points: 1, level: 1, tier: 2,
    ...grow(2, [
      [{ id: 'bake', name: 'Bake something from scratch' }, { id: 'bread', name: 'Bake a loaf of bread' }],
      [{ id: 'cook-ahead', name: 'Cook ahead for the week', finish: 'Meals in the fridge' }],
      [{ id: 'market-meal', name: 'Shop at a market and cook what you find' }],
    ]),
  },
  {
    id: 'spring-clean', name: 'Spring Clean', branch: 'hearth', points: 1, level: 8, tier: 3,
    ...grow(3, [
      [{ id: 'room', name: 'Clear out a whole room' }],
      [{ id: 'oven', name: 'Clean the oven' }],
      [{ id: 'windows', name: 'Wash the windows' }],
      [{ id: 'under-furniture', name: 'Clean under and behind the furniture' }],
    ]),
  },
  {
    id: 'discovery', name: 'Discovery', branch: 'knowledge', points: 1, level: 1, tier: 2,
    ...grow(2, [
      [{ id: 'museum', name: 'Visit a museum' }],
      [{ id: 'read-different', name: 'Read 20 pages of a kind of book you never pick' }],
      [{ id: 'write-learned', name: 'Write a page about something you learned' }, { id: 'teach', name: 'Teach someone something you know' }],
    ]),
  },
  {
    id: 'scholar', name: 'Scholar', branch: 'knowledge', points: 1, level: 11, tier: 3,
    ...grow(3, [
      [{ id: 'finish-book', name: 'Finish a book' }],
      [{ id: 'language-read', name: 'Read 10 pages in a language you’re learning' }],
      [{ id: 'language-movie', name: 'Watch a movie in a language you’re learning' }],
      [{ id: 'practice-test', name: 'Take a practice test' }],
    ]),
  },
  {
    id: 'making', name: 'Making', branch: 'craft', points: 1, level: 5, tier: 2,
    ...grow(2, [
      [{ id: 'story-page', name: 'Write one page of a story' }, { id: 'story', name: 'Finish a short story' }],
      [{ id: 'share-work', name: 'Show someone what you made' }],
      [{ id: 'gift', name: 'Make a gift by hand' }],
      [{ id: 'photos', name: 'Take photos for 30 minutes' }],
    ]),
  },
  {
    id: 'masterwork', name: 'Masterwork', branch: 'craft', points: 1, level: 14, tier: 3,
    ...grow(3, [
      [{ id: 'song', name: 'Learn a song by heart' }],
      [{ id: 'record-song', name: 'Record yourself playing a song' }],
      [{ id: 'paint', name: 'Paint a picture' }],
      [{ id: 'new-craft', name: 'Try a craft you’ve never done' }],
    ]),
  },
  {
    id: 'reflection', name: 'Reflection', branch: 'calm', points: 1, level: 1, tier: 2,
    ...grow(2, [
      [{ id: 'walk-no-phone', name: 'Take a walk without your phone' }],
      [{ id: 'week-review', name: 'Look back on your week in writing' }],
      [{ id: 'unsent-letter', name: 'Write a letter you won’t send' }],
    ]),
  },
  {
    id: 'retreat', name: 'Retreat', branch: 'calm', points: 1, level: 11, tier: 3,
    ...grow(3, [
      [{ id: 'free-morning', name: 'Spend a morning with no plans' }],
      [{ id: 'meditate-group', name: 'Meditate with a group' }],
      [{ id: 'meal-out', name: 'Take yourself out for a meal' }],
    ]),
  },
  {
    id: 'fellowship', name: 'Fellowship', branch: 'kinship', points: 1, level: 5, tier: 2,
    ...grow(2, [
      [{ id: 'visit', name: 'Visit someone you miss' }],
      [{ id: 'letter', name: 'Write a letter by hand' }],
      [{ id: 'day-out', name: 'Plan a day out together', finish: 'A day and a place picked' }],
      [{ id: 'relative', name: 'Ask an older relative about their life' }],
    ]),
  },
  {
    id: 'service', name: 'Service', branch: 'kinship', points: 1, level: 14, tier: 3,
    ...grow(3, [
      [{ id: 'volunteer', name: 'Volunteer for an hour' }],
      [{ id: 'cook-for', name: 'Cook a meal for someone who needs one' }],
      [{ id: 'big-job', name: 'Help a friend with a big job' }],
      [{ id: 'reunion', name: 'Bring old friends back together' }],
    ]),
  },
  {
    id: 'coin', name: 'Coin', branch: 'ledger', points: 1, level: 1, tier: 2,
    ...grow(2, [
      [{ id: 'subscription', name: 'Cancel a subscription you don’t use' }],
      [{ id: 'sell', name: 'Sell something you don’t need' }],
      [{ id: 'better-price', name: 'Get a better price on a bill' }],
    ]),
  },
  {
    id: 'foresight', name: 'Foresight', branch: 'ledger', points: 1, level: 8, tier: 3,
    ...grow(3, [
      [{ id: 'budget', name: 'Make a budget for the month' }],
      [{ id: 'taxes', name: 'Do an hour of tax paperwork' }],
      [{ id: 'back-up', name: 'Back up your photos and files' }],
      [{ id: 'resume', name: 'Update your résumé' }],
    ]),
  },
  {
    id: 'quiet', name: 'Quiet', branch: 'ward', points: 1, level: 1, tier: 2,
    ...grow(2, [
      [{ id: 'no-phone-early', name: 'No phone before breakfast' }, { id: 'no-phone-lunch', name: 'No phone before lunch' }],
      [{ id: 'no-work-late', name: 'No work after dinner' }, { id: 'no-work-off', name: 'No work on a day off' }],
      [{ id: 'no-news', name: 'No news' }],
    ]),
  },
  {
    id: 'stillness', name: 'Stillness', branch: 'ward', points: 1, level: 17, tier: 3,
    ...grow(3, [
      [{ id: 'no-phone-day', name: 'No phone all day' }],
      [{ id: 'no-screens-late', name: 'No screens after dinner' }],
      [{ id: 'no-spending', name: 'No spending money' }],
    ]),
  },
]

/* Apart from the skill tree. The categories only sort the list to choose from. Each cantrip
   takes a minute or two, needs nothing first and is as small on a bad day: one dish, not the
   dishes. Anything bigger is a spell. A limit is a sensible most for one day, not a target. */
export const CANTRIP_GROUPS: { name: string; cantrips: CatalogEntry[] }[] = [
  {
    name: 'Health',
    cantrips: [
      { id: 'water', name: 'Drink a glass of water', limit: 8 },
      { id: 'fruit', name: 'Eat a fruit or vegetable', limit: 5 },
      { id: 'stretch-1', name: 'Stretch for one minute', limit: 3 },
      { id: 'walk-2', name: 'Walk for two minutes', limit: 3 },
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
      { id: 'dish', name: 'Wash one dish', limit: 3 },
      { id: 'counter', name: 'Wipe one counter', limit: 3 },
      { id: 'put-away', name: 'Put one thing away', limit: 5 },
      { id: 'plant', name: 'Water one plant', limit: 3 },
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

/** No longer suggested, most of them for being too big, but still known to anyone who picked them. */
export const RETIRED_CANTRIPS: CatalogEntry[] = [
  { id: 'stretch', name: 'Stretch for five minutes', limit: 3 },
  { id: 'short-walk', name: 'Walk for five minutes', limit: 3 },
  { id: 'dishes', name: 'Do the dishes', finish: 'Sink empty', limit: 3 },
  { id: 'counters', name: 'Wipe the kitchen counters', limit: 3 },
  { id: 'tidy', name: 'Tidy up for five minutes', limit: 3 },
  { id: 'plants', name: 'Water the plants' },
  { id: 'flashcards', name: 'Review flashcards', finish: 'Every card in the set reviewed', options: ['5 cards', '10 cards'], limit: 3 },
  { id: 'dishwasher', name: 'Empty the dishwasher', finish: 'Everything put away', limit: 2 },
]

export const SPELLS = BOOKS.flatMap((b) => b.spells)

/** Offered in setup, which is for finding a first few things to do. The rest wait on the skill tree. */
const FIRST = [
  'walk', 'early-night', 'lift', 'workout', 'dinner', 'laundry', 'bathroom', 'bedding', 'drawer',
  'read', 'language', 'piano', 'project', 'journal', 'call-family', 'friend-plans', 'bill',
]
export const FIRST_SPELLS = SPELLS.filter((s) => FIRST.includes(s.id))

/** Every spell that has to be earned, in the starter books and the ones to open. */
export const HIGHER = [...BOOKS, ...POINT_BOOKS].flatMap((b) => b.higher)

/** Everything on the skill tree. */
export const TREE: CatalogEntry[] = [...BOOKS, ...POINT_BOOKS].flatMap((b) => [...b.spells, ...b.higher])

/** One from the lists above. The player's own are in the save, so look those up with `findCantrip`. */
export const cantripById = (id: string) => [...CANTRIPS, ...RETIRED_CANTRIPS].find((c) => c.id === id)
