import { useLayoutEffect, useState } from 'react'
import { offeredAbility } from './game/abilities'
import { CharacterView } from './components/CharacterView'
import { LevelUpModal } from './components/LevelUpModal'
import { Onboarding } from './components/Onboarding'
import { SpellbookView, type Shelf } from './components/SpellbookView'
import { TodayView } from './components/TodayView'
import { TopBar } from './components/TopBar'
import { XpGain } from './components/XpGain'
import { masteryReviews } from './game/mastery'
import { useGame } from './store'
import { BookIcon, SunIcon, StarIcon } from './ui/icons'

export type Tab = 'today' | 'spellbook' | 'character'

const TABS: { id: Tab; label: string; Icon: typeof SunIcon }[] = [
  { id: 'today', label: 'Today', Icon: SunIcon },
  { id: 'spellbook', label: 'Spellbook', Icon: BookIcon },
  { id: 'character', label: 'Character', Icon: StarIcon },
]

export default function App() {
  const { state } = useGame()
  const [tab, setTab] = useState<Tab>('today')
  const [shelf, setShelf] = useState<Shelf>('spells')
  // Counts each opening of a section, so it always starts on its first page.
  const [visit, setVisit] = useState(0)

  const open = (to: Tab, onShelf: Shelf = 'spells') => {
    setTab(to)
    setShelf(onShelf)
    setVisit((n) => n + 1)
  }

  // A section opens at its top, however far down the last one was.
  // Newer browsers return a promise from scrollTo, which React would take for a cleanup.
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [visit])

  const news = [offeredAbility(state) ? 'New ability' : '', masteryReviews(state).length > 0 ? 'Spell to review' : ''].filter(Boolean).join(', ')

  if (!state.onboarded) {
    return (
      <div className="app">
        <main>
          <Onboarding onFinish={() => setTab('today')} />
        </main>
      </div>
    )
  }

  return (
    <div className="app">
      <TopBar />

      <main>
        {tab === 'today' ? <TodayView key={visit} openCantrips={() => open('spellbook', 'cantrips')} /> : null}
        {tab === 'spellbook' ? <SpellbookView key={visit} shelf={shelf} onShelf={setShelf} /> : null}
        {tab === 'character' ? <CharacterView key={visit} /> : null}
      </main>

      <nav className="tabs" aria-label="Sections">
        {TABS.map(({ id, label, Icon }) => (
          <button
            className="tab"
            key={id}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => open(id)}
          >
            <Icon />
            {label}
            {id === 'character' && news ? <span className="tab-dot" role="img" aria-label={news} /> : null}
          </button>
        ))}
      </nav>

      <LevelUpModal />
      <XpGain />
    </div>
  )
}
