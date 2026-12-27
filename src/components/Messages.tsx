import { useEffect, useState } from 'react'
import { formatDay } from '../game/date'
import { messageList, ROPES, unreadNews, type Kept } from '../game/messages'
import type { Place, Tab } from '../place'
import { useGame } from '../store'
import { ChevronRightIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import type { Kind } from './QuestShelf'

/** Goes to a page of any section. `start` opens something there straight away. */
export type Open = (tab: Tab, page?: Partial<Place>, start?: Kind | null) => void

/** What the app has said, so something closed too soon can be found again. */
export function Messages({ open }: { open: Open }) {
  const { state, dispatch } = useGame()
  const [openId, setOpenId] = useState<string | null>(null)
  /** What was new as the page opened. The mark stays while it is being looked at. */
  const [fresh] = useState(() => unreadNews(state))
  useEffect(() => { dispatch({ type: 'readNews' }) }, [])

  const list = messageList(state)
  const opened = list.find((m) => m.id === openId)
  const close = () => setOpenId(null)

  const go = (id: NonNullable<Kept['does']>['id']) => {
    close()
    if (id === ROPES) {
      dispatch({ type: 'acceptIntro' })
      open('today')
    } else open('spellbook', { shelf: 'quests' }, id === 'campaigns' ? 'ready' : 'quest')
  }

  return (
    <section className="section" aria-label="Messages">
      {list.length === 0 ? <p className="empty-note">Nothing yet. Tips, milestones and level ups are kept here once you’ve seen them.</p> : null}
      {list.map((m) => (
        <button className="message" aria-haspopup="dialog" onClick={() => setOpenId(m.id)} key={m.id}>
          <span>
            {m.title}
            <small>{formatDay(m.on, state.today)} · {m.about}</small>
          </span>
          {fresh.includes(m.id) ? <span className="message-dot" role="img" aria-label="New" /> : null}
          <ChevronRightIcon />
        </button>
      ))}
      {opened ? (
        <Sheet
          title={opened.title}
          subtitle={`${formatDay(opened.on, state.today)} · ${opened.about}`}
          onClose={close}
          footer={opened.does ? <button className="btn primary wide gap-top" onClick={() => go(opened.does!.id)}>{opened.does.button}</button> : undefined}
        >
          {opened.lines.map((line) => <p className="day-sub" key={line}>{line}</p>)}
        </Sheet>
      ) : null}
    </section>
  )
}
