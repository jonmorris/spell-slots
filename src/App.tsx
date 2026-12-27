import { useEffect, useLayoutEffect, useState } from 'react'
import { offeredAbility } from './game/abilities'
import { Beneath } from './components/Beneath'
import { CharacterView } from './components/CharacterView'
import { Onboarding } from './components/Onboarding'
import type { Kind } from './components/QuestShelf'
import { SpellbookView } from './components/SpellbookView'
import { TodayView } from './components/TodayView'
import { TopBar } from './components/TopBar'
import { XpGain } from './components/XpGain'
import { unreadNews } from './game/messages'
import { masteryReviews } from './game/mastery'
import { START, firstPlace, keepPlace, type Place, type Tab } from './place'
import { PREVIEW } from './preview'
import { keepSaves } from './keepSaves'
import { useGame } from './store'
import { useKeepFocus } from './ui/useKeepFocus'
import { BookIcon, SunIcon, StarIcon } from './ui/icons'

const TABS: { id: Tab; label: string; Icon: typeof SunIcon }[] = [
  { id: 'today', label: 'Focus', Icon: SunIcon },
  { id: 'spellbook', label: 'Spellbook', Icon: BookIcon },
  { id: 'character', label: 'Character', Icon: StarIcon },
]

/** Tells the two sites apart, since each keeps its own save. */
function PreviewNote() {
  return <aside className="preview-note" aria-label="Preview"><b>Preview</b> The real app is at dailyspellslots.com.</aside>
}

export default function App() {
  const { state, dispatch } = useGame()
  const [place, setPlace] = useState(firstPlace)
  useKeepFocus()
  // Counts each opening of a section, so it always starts on its first page.
  const [visit, setVisit] = useState(0)

  /** What a tip or message asked to start, until the next move. */
  const [starting, setStarting] = useState<Kind | null>(null)

  const [logOpen, setLogOpen] = useState(false)

  const { tab } = place
  const turnTo = (page: Partial<Place>) => setPlace((at) => ({ ...at, ...page }))
  const open = (to: Tab, page: Partial<Place> = {}, start: Kind | null = null) => {
    setStarting(start)
    setPlace({ ...START, ...page, tab: to })
    setVisit((n) => n + 1)
  }

  useEffect(() => keepPlace(place), [place])
  useEffect(() => { if (state.onboarded) keepSaves() }, [state.onboarded])

  // The intro quest has steps for looking at these.
  const seesTree = state.onboarded && tab === 'spellbook' && place.shelf === 'tree'
  useEffect(() => { if (seesTree) dispatch({ type: 'look', at: 'tree' }) }, [seesTree])
  useEffect(() => { if (logOpen) dispatch({ type: 'look', at: 'xp' }) }, [logOpen])

  // A section opens at its top, however far down the last one was.
  // Newer browsers return a promise from scrollTo, which React would take for a cleanup.
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [visit])

  /** What waits in a section, marked by a dot on its tab. */
  const news: Partial<Record<Tab, string>> = {
    spellbook: masteryReviews(state).length > 0 ? 'Spell to review' : undefined,
    character: offeredAbility(state) ? 'New ability' : unreadNews(state).length > 0 ? 'New message' : undefined,
  }

  if (!state.onboarded) {
    return (
      <div className="app">
        {PREVIEW ? <PreviewNote /> : null}
        <main>
          <Onboarding onFinish={() => open('today')} />
        </main>
      </div>
    )
  }

  return (
    <div className="app">
      <TopBar logOpen={logOpen} onLog={setLogOpen} />
      {PREVIEW ? <PreviewNote /> : null}

      <main>
        {tab === 'today' ? <TodayView key={visit} day={place.day} onDay={(day) => turnTo({ day })} openCantrips={() => open('spellbook', { shelf: 'cantrips' })} open={open} openLog={() => setLogOpen(true)} /> : null}
        {tab === 'spellbook' ? <SpellbookView key={visit} start={starting} shelf={place.shelf} onShelf={(shelf) => turnTo({ shelf })} /> : null}
        {tab === 'character' ? <CharacterView key={visit} page={place.page} onPage={(page) => turnTo({ page })} open={open} /> : null}
      </main>

      <nav className="tabs" aria-label="Sections">
        <Beneath />
        {TABS.map(({ id, label, Icon }) => (
          <button
            className="tab"
            key={id}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => open(id)}
          >
            <Icon />
            {label}
            {news[id] ? <span className="tab-dot" role="img" aria-label={news[id]} /> : null}
          </button>
        ))}
      </nav>

      <XpGain />
    </div>
  )
}
