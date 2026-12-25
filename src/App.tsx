import { useState } from 'react'
import { offeredAbility } from './game/abilities'
import { CharacterView } from './components/CharacterView'
import { LevelUpModal } from './components/LevelUpModal'
import { Onboarding } from './components/Onboarding'
import { SpellbookView, type Shelf } from './components/SpellbookView'
import { TodayView } from './components/TodayView'
import { TopBar } from './components/TopBar'
import { useGame } from './store'
import { BookIcon, OrbIcon, StarIcon } from './ui/icons'

export type Tab = 'today' | 'spellbook' | 'character'

const TABS: { id: Tab; label: string; Icon: typeof OrbIcon }[] = [
  { id: 'today', label: 'Today', Icon: OrbIcon },
  { id: 'spellbook', label: 'Spellbook', Icon: BookIcon },
  { id: 'character', label: 'Character', Icon: StarIcon },
]

export default function App() {
  const { state } = useGame()
  const [tab, setTab] = useState<Tab>('today')
  const [shelf, setShelf] = useState<Shelf>('spells')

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

      <main id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'today' ? <TodayView openCantrips={() => {
          setShelf('cantrips')
          setTab('spellbook')
        }} /> : null}
        {tab === 'spellbook' ? <SpellbookView shelf={shelf} onShelf={setShelf} /> : null}
        {tab === 'character' ? <CharacterView /> : null}
      </main>

      <nav className="tabs" role="tablist" aria-label="Sections">
        {TABS.map(({ id, label, Icon }) => (
          <button
            className="tab"
            key={id}
            id={`tab-${id}`}
            role="tab"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setTab(id)}
          >
            <Icon />
            {label}
            {id === 'character' && offeredAbility(state) ? <span className="tab-dot" role="img" aria-label="New ability" /> : null}
          </button>
        ))}
      </nav>

      <LevelUpModal />
    </div>
  )
}
