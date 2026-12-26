/**
 * Whether a backup someone brings in is whole. A file can say it is a save and still hold
 * the wrong kind of thing somewhere, which would only show later as a screen that won't open.
 */

import type { GameState } from './types'

type Shape = Kind | { list: Shape } | { byKey: Shape } | { [field: string]: Shape }
/** One ending in `?` can also be missing or null, as fields added later are in an older backup. */
type Kind = 'text' | 'text?' | 'date' | 'date?' | 'number' | 'number?' | 'flag' | 'flag?'

const DATE = /^\d{4}-\d{2}-\d{2}$/

const done = { done: 'flag', doneAt: 'number?', timeZone: 'text?' } as const
const collections: Shape = { list: { id: 'text', name: 'text', members: { list: { kind: 'text', id: 'text' } } } }

const prepared: Shape = { list: { id: 'text', spellId: 'text', name: 'text', cue: 'text?', target: 'text?', tier: 'number?', xp: 'number?', due: 'date?', amount: 'number?', ...done } }

/** Fields that are either nothing at all or a whole record. */
type MaybeField = 'signature' | 'sideQuest' | 'concentration'

/** Lists every field of the state, so adding or renaming one there fails the build until it is here. */
const SAVE: Record<Exclude<keyof GameState, 'version' | MaybeField>, Shape> = {
  onboarded: 'flag',
  today: 'date',
  enrolledOn: 'date',
  xp: 'number',
  balance: 'number',
  xpFrom: 'date',
  level: 'number',
  seenLevel: 'number',
  preferredLimit: 'number?',
  debugDays: 'number?',
  interest: 'text?',
  levelLog: { list: { level: 'number', date: 'date' } },
  savedCantrips: { list: 'text' },
  writtenCantrips: { list: { id: 'text', name: 'text' } },
  castLimits: { byKey: 'number' },
  abilities: { byKey: 'text' },
  settings: { reduceMotion: 'flag', vibrate: 'flag', sound: 'flag', frame: 'text?' },
  cantrips: { list: { cantripId: 'text', option: 'text?', startsOn: 'date', endsOn: 'date?' } },
  spells: {
    list: {
      id: 'text', name: 'text', notes: 'text', due: 'date?', checklist: { list: 'text' }, cue: 'text', fallback: 'text',
      target: 'number', catalogId: 'text?', archived: 'flag', createdAt: 'number', declinedTarget: 'number',
      eligibleOn: 'date?', askAfter: 'date?', ward: 'flag',
    },
  },
  days: {
    byKey: {
      date: 'date',
      ahead: 'flag?',
      items: prepared,
      cantrips: { list: { cantripId: 'text', name: 'text', times: 'number?', ...done } },
      extras: { list: { id: 'text', name: 'text', spellId: 'text?' } },
    },
  },
  combinations: collections,
  books: collections,
  challenges: { list: { id: 'text', challengeId: 'text', spellId: 'text?', startedOn: 'date', doneOn: 'date?' } },
  campaigns: {
    list: {
      id: 'text', name: 'text', startedOn: 'date', doneOn: 'date?',
      milestones: { list: { id: 'text', name: 'text', needed: 'number', spellIds: { list: 'text' }, doneOn: 'date?', byHand: 'flag' } },
    },
  },
  accomplishments: { list: { id: 'text', kind: 'text', sourceId: 'text', name: 'text', date: 'date' } },
  earned: { list: { catalogId: 'text', on: 'date', answered: 'flag' } },
  bought: { list: { bookId: 'text', price: 'number', points: 'number?', on: 'date' } },
}

const MAYBE: Record<MaybeField, Shape> = {
  signature: { spellId: 'text', art: 'number' },
  sideQuest: { id: 'text', name: 'text', doneOn: 'date?' },
  concentration: { itemId: 'text' },
}

const MAYBE_ON_SPELL: Record<string, Shape> = {
  tiers: { list: 'text' },
  learned: { minimum: 'text', on: 'date' },
  goal: { total: 'number', start: 'number', unit: 'text', session: 'number', finishedOn: 'date?' },
}

const MAYBE_ON_DAY: Record<string, Shape> = { finishedWith: { list: 'text' }, rest: { aside: prepared } }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function isKind(value: unknown, kind: Kind): boolean {
  if (kind.endsWith('?')) return value === undefined || value === null || isKind(value, kind.slice(0, -1) as Kind)
  if (kind === 'text') return typeof value === 'string'
  if (kind === 'date') return typeof value === 'string' && DATE.test(value)
  if (kind === 'number') return typeof value === 'number' && Number.isFinite(value)
  return typeof value === 'boolean'
}

function fits(value: unknown, shape: Shape): boolean {
  if (typeof shape === 'string') return isKind(value, shape)
  if ('list' in shape) return Array.isArray(value) && value.every((v) => fits(v, shape.list as Shape))
  if (!isRecord(value)) return false
  if ('byKey' in shape) return Object.values(value).every((v) => fits(v, shape.byKey as Shape))
  return Object.entries(shape).every(([field, inner]) => fits(value[field], inner))
}

const fitsMaybe = (value: Record<string, unknown>, shapes: Record<string, Shape>) =>
  Object.entries(shapes).every(([field, shape]) => value[field] === undefined || value[field] === null || fits(value[field], shape))

/** Whether a backup's own XP and level can be read. Loading would replace broken ones with a guess, and lose what was earned. */
export function hasProgress(raw: unknown): boolean {
  return isRecord(raw) && (raw.version !== 2 || fits(raw, { xp: 'number', level: 'number' }))
}

/** Checks a save once it has been brought up to date, so older backups are judged by what they become. */
export function isWhole(state: unknown): boolean {
  if (!isRecord(state) || !fits(state, SAVE as Shape) || !fitsMaybe(state, MAYBE as Record<string, Shape>)) return false
  return (state.spells as Record<string, unknown>[]).every((s) => fitsMaybe(s, MAYBE_ON_SPELL))
    && Object.values(state.days as Record<string, Record<string, unknown>>).every((d) => fitsMaybe(d, MAYBE_ON_DAY))
}
