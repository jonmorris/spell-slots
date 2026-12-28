import { useEffect, useState } from 'react'
import { formatDay } from '../game/date'
import { messageList, unreadNews } from '../game/messages'
import { useGame } from '../store'
import { ChevronRightIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'

/** What the app has said, so something closed too soon can be found again. */
export function Messages() {
  const { state, dispatch } = useGame()
  const [openId, setOpenId] = useState<string | null>(null)
  /** What was new as the page opened. The mark stays while it is being looked at. */
  const [fresh] = useState(() => unreadNews(state))
  useEffect(() => { dispatch({ type: 'readNews' }) }, [])

  const list = messageList(state)
  const opened = list.find((m) => m.id === openId)
  const close = () => setOpenId(null)

  return (
    <section className="section" aria-label="Messages">
      {list.length === 0 ? <p className="empty-note">Nothing yet. Your level ups are kept here, and milestones such as your 10th spell.</p> : null}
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
        >
          {opened.lines.map((line) => <p className="day-sub" key={line}>{line}</p>)}
        </Sheet>
      ) : null}
    </section>
  )
}
