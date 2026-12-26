import type { CatalogEntry } from './catalog'
import type { InterestId } from './types'

export interface Interest {
  id: InterestId
  name: string
  /** Spells to try. They cost a slot like any other. */
  variations: CatalogEntry[]
  /** Spells and wards on the skill tree that count towards its challenge, with their higher tiers. */
  related: string[]
}

export const INTERESTS: Interest[] = [
  {
    id: 'knowledge',
    name: 'Knowledge',
    variations: [
      { id: 'read-ten-minutes', name: 'Read for 10 minutes' },
      { id: 'finish-chapter', name: 'Finish a chapter' },
      { id: 'explain-it', name: 'Write down what you learned', finish: 'One paragraph written' },
    ],
    related: [
      'read', 'lesson', 'language', 'study', 'course', 'documentary', 'museum', 'read-different', 'write-learned',
      'finish-book', 'language-read', 'language-movie', 'practice-test', 'no-social', 'no-news',
    ],
  },
  {
    id: 'fitness',
    name: 'Fitness',
    variations: [
      { id: 'walk-new-route', name: 'Walk a route you haven’t tried' },
      { id: 'strength-session', name: 'Do a strength session' },
      { id: 'mobility-session', name: 'Do 20 minutes of mobility work' },
    ],
    related: [
      'walk', 'run-1', 'stretch-10', 'bike', 'swim', 'class', 'laps', 'hike', 'run-30', 'run-5k',
      'workout', 'lift', 'pushups', 'squats', 'rows', 'planks', 'lunges', 'deadlift', 'overhead-press', 'train-friend',
      'pushups-raised', 'pull-up-full', 'new-lift', 'form-check',
      'no-alcohol', 'no-sugar',
    ],
  },
  {
    id: 'creativity',
    name: 'Creativity',
    variations: [
      { id: 'sketch', name: 'Sketch for 15 minutes' },
      { id: 'write-page', name: 'Write one page' },
      { id: 'share-work', name: 'Show someone what you made' },
    ],
    related: ['piano', 'journal', 'draw', 'sew', 'story-page', 'gift', 'photos', 'song', 'record-song', 'paint', 'new-craft'],
  },
]

export const VARIATIONS = INTERESTS.flatMap((i) => i.variations)

export const interestById = (id: InterestId | null) => INTERESTS.find((i) => i.id === id) ?? null
