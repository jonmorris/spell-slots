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
      { id: 'read-ten-minutes', name: 'Read for 10 minutes', finish: 'Ten minutes read' },
      { id: 'finish-chapter', name: 'Finish a chapter', finish: 'One chapter finished' },
      { id: 'explain-it', name: 'Write down what you learned', finish: 'One paragraph written' },
    ],
    related: ['read', 'lesson', 'language'],
  },
  {
    id: 'fitness',
    name: 'Fitness',
    variations: [
      { id: 'walk-new-route', name: 'Walk a route you haven’t tried', finish: 'Route walked' },
      { id: 'strength-session', name: 'Do a strength session', finish: 'Session finished' },
      { id: 'mobility-session', name: 'Do 20 minutes of mobility work', finish: '20 minutes done' },
    ],
    related: ['walk', 'workout', 'class', 'run'],
  },
  {
    id: 'creativity',
    name: 'Creativity',
    variations: [
      { id: 'sketch', name: 'Sketch for 15 minutes', finish: '15 minutes drawn' },
      { id: 'write-page', name: 'Write one page', finish: 'One page written' },
      { id: 'share-work', name: 'Show someone what you made', finish: 'One piece shown' },
    ],
    related: ['piano', 'journal', 'story-page'],
  },
]

export const VARIATIONS = INTERESTS.flatMap((i) => i.variations)

export const interestById = (id: InterestId | null) => INTERESTS.find((i) => i.id === id) ?? null
