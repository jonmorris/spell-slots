import type { CatalogEntry } from './catalog'
import type { InterestId } from './types'

export interface Interest {
  id: InterestId
  name: string
  /** Spells to try. They cost a slot like any other. */
  variations: CatalogEntry[]
  /** Spells from the starter books that count towards its challenge. */
  related: string[]
}

export const INTERESTS: Interest[] = [
  {
    id: 'knowledge',
    name: 'Knowledge',
    variations: [
      { id: 'read-ten-minutes', name: 'Read for 10 minutes', finish: 'Ten minutes read', cadence: 'daily' },
      { id: 'finish-chapter', name: 'Finish a chapter', finish: 'One chapter finished', cadence: 'weekly' },
      { id: 'explain-it', name: 'Write down what you learned', finish: 'One paragraph written', cadence: 'weekly' },
    ],
    related: ['read', 'lesson'],
  },
  {
    id: 'fitness',
    name: 'Fitness',
    variations: [
      { id: 'walk-new-route', name: 'Walk a route you haven’t tried', finish: 'Route walked', cadence: 'weekly' },
      { id: 'strength-session', name: 'Do a strength session', finish: 'Session finished', cadence: 'weekly' },
      { id: 'mobility-session', name: 'Do 20 minutes of mobility work', finish: '20 minutes done', cadence: 'weekly' },
    ],
    related: ['walk', 'workout', 'class'],
  },
  {
    id: 'creativity',
    name: 'Creativity',
    variations: [
      { id: 'sketch', name: 'Sketch for 15 minutes', finish: '15 minutes drawn', cadence: 'daily' },
      { id: 'write-page', name: 'Write one page', finish: 'One page written', cadence: 'daily' },
      { id: 'share-work', name: 'Show someone what you made', finish: 'One piece shown', cadence: 'weekly' },
    ],
    related: ['piano'],
  },
]

export const VARIATIONS = INTERESTS.flatMap((i) => i.variations)

export const interestById = (id: InterestId | null) => INTERESTS.find((i) => i.id === id) ?? null
