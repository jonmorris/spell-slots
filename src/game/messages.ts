import { ABILITIES } from './abilities'
import { booksLeft } from './books'
import { levelInfo, rankFor, rankIndex } from './config'
import { milestoneText, type MilestoneKind, type ReachedMilestone } from './milestones'
import type { GameState, Message } from './types'

/* On trial: the page that keeps what the app told the player. Nothing here pops up or runs on a
   schedule. See docs/DECISIONS.md, "Tips and messages". */

export type MessageAction =
  /** Notes that the Messages page was opened, which is all it takes to read what's new. */
  { type: 'readNews' }

/** What is new in the app, newest first. Only people who were here before it hear about it. */
export const NEWS: { id: string; on: string; title: string; text: string }[] = [
  {
    id: 'news-messages', on: '2026-12-27',
    title: 'Closed something too soon? It’s here',
    text: 'From now on, milestones stay on this page after you close them. Your level ups and anything new in the app are here too.',
  },
]

const find = (state: GameState, id: string) => state.messages.find((m) => m.id === id)
const put = (state: GameState, message: Message): GameState => ({ ...state, messages: [...state.messages.filter((m) => m.id !== message.id), message] })

const newsFor = (state: GameState) => NEWS.filter((n) => n.on > state.enrolledOn && n.on <= state.today)

export const unreadNews = (state: GameState): string[] => newsFor(state).filter((n) => !find(state, n.id)).map((n) => n.id)

/** Marks everything new as read. */
export function readNews(state: GameState): GameState {
  const unread = unreadNews(state)
  return unread.length === 0 ? state : { ...state, messages: [...state.messages, ...unread.map((id) => ({ id, on: state.today, closed: true }))] }
}

/** Keeps a milestone that was just closed. */
export const keepMilestone = (state: GameState, { kind, at }: ReachedMilestone): GameState => put(state, { id: `${kind}-${at}`, on: state.today, closed: true })

/** What a level brings that doesn't depend on the player. */
export function levelGains(from: number, to: number): string[] {
  const before = levelInfo(from)
  const now = levelInfo(to)
  return [
    now.slots > before.slots ? `Your magic runs deeper: ${now.slots} slots a day` : '',
    now.cantrips > before.cantrips ? `Room for ${now.cantrips} cantrips` : '',
  ].filter(Boolean)
}

export interface Kept {
  id: string
  on: string
  /** What sort of message it is, such as "Milestone". */
  about: string
  title: string
  lines: string[]
}

/** Everything on the Messages page, newest first. */
export function messageList(state: GameState): Kept[] {
  const kept = state.messages.flatMap(({ id, on }): Kept[] => {
    // Anything else is from another version of the app, such as a tip about quests.
    const [kind, at] = id.split('-')
    if ((kind !== 'spells' && kind !== 'days') || !(Number(at) > 0)) return []
    const { title, line } = milestoneText({ kind: kind as MilestoneKind, at: Number(at) })
    return [{ id, on, about: 'Milestone', title, lines: [line] }]
  })
  const news = newsFor(state).map(({ id, on, title, text }): Kept => ({ id, on, about: 'New in the app', title, lines: [text] }))
  const levels = state.levelLog.filter((l) => l.level > 1).map(({ level, date }): Kept => {
    const gains = levelGains(level - 1, level)
    const rank = rankIndex(level) > rankIndex(level - 1) ? [`Your new rank is ${rankFor(level)}.`] : []
    const abilities = ABILITIES.filter((a) => a.level === level).map((a) => `New ability: ${a.name}.`)
    const lines = [...rank, ...gains.map((g) => `${g}.`), ...(booksLeft(state) ? ['1 skill point to open a new book.'] : []), ...abilities]
    return { id: `level-${level}`, on: date, about: 'Level up', title: `Level ${level}`, lines }
  })
  // Later ones are added at the end, so among those of one day the last goes first.
  return [...levels, ...kept, ...news].map((m, i) => ({ m, i })).sort((a, b) => b.m.on.localeCompare(a.m.on) || b.i - a.i).map(({ m }) => m)
}
