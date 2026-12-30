/**
 * Whether a backup someone brings in is whole. A file can say it is a save and still hold
 * the wrong kind of thing somewhere, which would only show later as a screen that won't open.
 */

import type { Day, GameState, Item, Reminder, Spell } from './types'

/** `maybe` is either nothing at all or the whole thing. */
type Shape = Kind | { maybe: Shape } | { list: Shape } | { byKey: Shape } | { [field: string]: Shape }
/** One ending in `?` can also be missing or null, as fields added later are in an older backup. */
type Kind = 'time' | 'text' | 'text?' | 'date' | 'date?' | 'number' | 'number?' | 'flag' | 'flag?'

const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

const done = { done: 'flag', doneAt: 'number?', timeZone: 'text?' } as const
const collections: Shape = { list: { id: 'text', name: 'text', members: { list: { kind: 'text', id: 'text' } } } }

/*
 * These list every field of their type, so adding or renaming one there fails the build until
 * it is here.
 */

const SPELL: Record<keyof Spell, Shape> = {
  id: 'text', name: 'text', notes: 'text', due: 'date?', checklist: { list: 'text' }, cue: 'text', fallback: 'text',
  tiers: { maybe: { list: 'text' } },
  pastTiers: { list: { tiers: { list: 'text' }, until: 'text' } },
  target: 'number', catalogId: 'text?', archived: 'flag', createdAt: 'number', declinedTarget: 'number',
  eligibleOn: 'date?', askAfter: 'date?',
  learned: { maybe: { minimum: 'text', on: 'date' } },
  goal: { maybe: { total: 'number', start: 'number', unit: 'text', session: 'number', finishedOn: 'date?' } },
  ward: 'flag',
  repeat: { list: 'number' },
}

const ITEM: Record<keyof Item, Shape> = {
  id: 'text', spellId: 'text', name: 'text', cue: 'text?', target: 'text?', tier: 'number?',
  checklist: { maybe: { list: { text: 'text', done: 'flag' } } },
  xp: 'number?', due: 'date?', amount: 'number?', ward: 'flag?', late: 'flag?', closed: 'flag?', repeat: 'flag?', cheer: 'text?',
  runId: 'text?', step: 'text?',
  ...done,
}

const DAY: Record<keyof Day, Shape> = {
  date: 'date',
  items: { list: ITEM },
  cantrips: { list: { cantripId: 'text', name: 'text', times: 'number?', ...done } },
  extras: { list: { id: 'text', name: 'text', spellId: 'text?', questId: 'text?' } },
  ahead: 'flag?',
  finishedWith: { maybe: { list: 'text' } },
  rest: { maybe: { aside: { list: ITEM } } },
}

const REMINDER: Record<keyof Reminder, Shape> = { id: 'text', time: 'time', days: { list: 'number' }, on: 'flag', text: 'text', names: 'flag' }

const SETTINGS: Record<keyof GameState['settings'], Shape> = { reduceMotion: 'flag', vibrate: 'flag', sound: 'flag', holdToCast: 'flag', frame: 'text?', southern: 'flag', foldCantrips: 'flag' }

const SAVE: Record<Exclude<keyof GameState, 'version'>, Shape> = {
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
  settings: SETTINGS,
  cantrips: { list: { cantripId: 'text', option: 'text?', startsOn: 'date', endsOn: 'date?' } },
  spells: { list: SPELL },
  days: { byKey: DAY },
  combinations: collections,
  books: collections,
  challenges: { list: { id: 'text', challengeId: 'text', spellId: 'text?', startedOn: 'date', doneOn: 'date?' } },
  campaigns: {
    list: {
      id: 'text', name: 'text', startedOn: 'date', doneOn: 'date?',
      milestones: { list: { id: 'text', name: 'text', needed: 'number', spellIds: { list: 'text' }, doneOn: 'date?', byHand: 'flag' } },
    },
  },
  accomplishments: { list: { id: 'text', kind: 'text', sourceId: 'text', name: 'text', date: 'date', xp: 'number?' } },
  earned: { list: { catalogId: 'text', on: 'date', answered: 'flag', said: 'flag?' } },
  bought: { list: { bookId: 'text', price: 'number', points: 'number?', on: 'date' } },
  signature: { maybe: { spellId: 'text', art: 'number' } },
  sideQuest: { maybe: { id: 'text', name: 'text', doneOn: 'date?' } },
  quests: {
    list: {
      id: 'text', name: 'text', startedOn: 'date', aside: 'flag', doneOn: 'date?',
      groups: { list: { id: 'text', name: 'text', tasks: { list: { id: 'text', name: 'text', doneOn: 'date?' } } } },
    },
  },
  runs: {
    list: {
      id: 'text', campaignId: 'text', name: 'text', spellId: 'text?', earlier: { list: 'text' }, startsOn: 'date', endsOn: 'date?', filledFor: 'date?',
      skipped: { list: 'text' }, doneOn: 'date?', leftOn: 'date?',
    },
  },
  milestones: { spells: 'number', days: 'number' },
  reminders: { list: REMINDER },
  messages: { list: { id: 'text', on: 'date', closed: 'flag' } },
  concentration: { maybe: { itemId: 'text', timer: { maybe: { elapsed: 'number', runningSince: 'number?' } } } },
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function isKind(value: unknown, kind: Kind): boolean {
  if (kind.endsWith('?')) return value === undefined || value === null || isKind(value, kind.slice(0, -1) as Kind)
  if (kind === 'text') return typeof value === 'string'
  if (kind === 'date') return typeof value === 'string' && DATE.test(value)
  if (kind === 'time') return typeof value === 'string' && TIME.test(value)
  if (kind === 'number') return typeof value === 'number' && Number.isFinite(value)
  return typeof value === 'boolean'
}

function fits(value: unknown, shape: Shape): boolean {
  if (typeof shape === 'string') return isKind(value, shape)
  if ('maybe' in shape) return value === undefined || value === null || fits(value, shape.maybe as Shape)
  if ('list' in shape) return Array.isArray(value) && value.every((v) => fits(v, shape.list as Shape))
  if (!isRecord(value)) return false
  if ('byKey' in shape) return Object.values(value).every((v) => fits(v, shape.byKey as Shape))
  return Object.entries(shape).every(([field, inner]) => fits(value[field], inner))
}

/** Whether a backup's own XP and level can be read. Loading would replace broken ones with a guess, and lose what was earned. */
export function hasProgress(raw: unknown): boolean {
  return isRecord(raw) && (raw.version !== 2 || fits(raw, { xp: 'number', level: 'number' }))
}

/** Checks a save once it has been brought up to date, so older backups are judged by what they become. */
export const isWhole = (state: unknown): boolean => fits(state, SAVE)
