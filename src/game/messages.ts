import { ABILITIES } from './abilities'
import { booksLeft } from './books'
import { levelInfo, rankFor, rankIndex } from './config'
import { INTRO_ID } from './intro'
import { milestoneText, type MilestoneKind, type ReachedMilestone } from './milestones'
import { freeSlots, getDay, planLimit } from './state'
import type { GameState, Message } from './types'

/* On trial: the offer of the first quest, two tips, and the page that keeps whatever was closed.
   Nothing here pops up or runs on a schedule. See docs/DECISIONS.md, "Tips and messages". */

export type TipId = 'own-quest' | 'campaigns'

export type MessageAction =
  /** Notes the tip that is due as Focus is opened, so it is only ever shown on one day. */
  | { type: 'noteTip' }
  | { type: 'closeMessage'; id: string }
  /** Notes that the Messages page was opened, which is all it takes to read what's new. */
  | { type: 'readNews' }

/** The offer of the intro quest. */
export const ROPES = 'ropes'

interface Text {
  title: string
  text: string
  button: string
}

export const OFFER: Text = {
  title: 'Learn the ropes',
  text: 'A quest is a list you check off as you go. This one shows you around the app.',
  button: 'Accept quest',
}

export const TIPS: Record<TipId, Text & { about: string; due: (state: GameState) => boolean; used: (state: GameState) => boolean }> = {
  'own-quest': {
    title: 'Got something too big for one spell?',
    text: 'Planning a trip or clearing out a closet can be a quest, with a list to check off as you go.',
    button: 'Make a quest',
    about: 'Your own quests',
    due: (s) => s.quests.some((q) => q.id === INTRO_ID && q.doneOn),
    used: (s) => hasOwnQuest(s),
  },
  campaigns: {
    title: 'Want your spells picked for you?',
    text: 'Pick a campaign, such as a week of small kitchen jobs, and each day’s spells go into your slots for you.',
    button: 'See campaigns',
    about: 'Campaigns',
    // With one slot a campaign would take the whole day, so it waits for a second.
    due: (s) => planLimit(s) > 1 && getDay(s, s.today).items.length > 0 && freeSlots(s, s.today) > 0,
    used: (s) => s.runs.length > 0,
  },
}

const TIP_IDS = Object.keys(TIPS) as TipId[]

/** What is new in the app, newest first. Only people who were here before it hear about it. */
export const NEWS: { id: string; on: string; title: string; text: string }[] = [
  {
    id: 'news-messages', on: '2026-12-27',
    title: 'Closed a tip too soon? It’s here',
    text: 'From now on, tips and milestones stay on this page after you close them. Your level ups and anything new in the app are here too.',
  },
]

/** Whether the player ever had a quest besides the intro, even one they deleted after doing some of it. */
const hasOwnQuest = (state: GameState) =>
  state.quests.some((q) => q.id !== INTRO_ID) || Object.values(state.days).some((d) => d.extras.some((x) => x.questId && x.questId !== INTRO_ID))

const find = (state: GameState, id: string) => state.messages.find((m) => m.id === id)
const put = (state: GameState, message: Message): GameState => ({ ...state, messages: [...state.messages.filter((m) => m.id !== message.id), message] })

/** Whether the first quest is waiting for a yes or no. */
export const offersIntro = (state: GameState): boolean => find(state, ROPES)?.closed === false

/** The tip on Focus today. One that wasn't closed goes by itself the next day, or once they use what it is about. */
export const tipToday = (state: GameState): TipId | null =>
  TIP_IDS.find((id) => state.messages.some((m) => m.id === id && !m.closed && m.on === state.today) && !TIPS[id].used(state)) ?? null

/** Whether a tip came up today, even one closed since. */
export const tippedToday = (state: GameState, id: TipId): boolean => find(state, id)?.on === state.today

/** One tip a day at most, each only once. None while the first quest is still on offer, or on a rest day, when it would be folded away unseen. */
function dueTip(state: GameState): TipId | null {
  if (offersIntro(state) || getDay(state, state.today).rest || TIP_IDS.some((id) => tippedToday(state, id))) return null
  return TIP_IDS.find((id) => !find(state, id) && TIPS[id].due(state) && !TIPS[id].used(state)) ?? null
}

const newsFor = (state: GameState) => NEWS.filter((n) => n.on > state.enrolledOn && n.on <= state.today)

export const unreadNews = (state: GameState): string[] => newsFor(state).filter((n) => !find(state, n.id)).map((n) => n.id)

export function applyMessage(state: GameState, action: MessageAction): GameState {
  if (action.type === 'noteTip') {
    const id = dueTip(state)
    return id ? put(state, { id, on: state.today, closed: false }) : state
  }
  if (action.type === 'closeMessage') {
    const message = find(state, action.id)
    return message && !message.closed ? { ...state, messages: state.messages.map((m) => (m === message ? { ...m, closed: true } : m)) } : state
  }
  const unread = unreadNews(state)
  return unread.length === 0 ? state : { ...state, messages: [...state.messages, ...unread.map((id) => ({ id, on: state.today, closed: true }))] }
}

/** Offers the first quest, as setup ends. */
export const offerIntro = (state: GameState): GameState => put(state, { id: ROPES, on: state.today, closed: false })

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
  /** Something it still offers to do. */
  does?: { id: typeof ROPES | TipId; button: string }
}

/** Everything on the Messages page, newest first. */
export function messageList(state: GameState): Kept[] {
  const kept = state.messages.flatMap(({ id, on }): Kept[] => {
    if (id === ROPES) {
      const taken = state.quests.some((q) => q.id === INTRO_ID)
      return [{ id, on, about: 'Your first quest', title: OFFER.title, lines: [OFFER.text], does: taken ? undefined : { id, button: OFFER.button } }]
    }
    const tip = TIPS[id as TipId]
    if (tip) return [{ id, on, about: tip.about, title: tip.title, lines: [tip.text], does: { id: id as TipId, button: tip.button } }]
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
