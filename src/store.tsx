import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import { abilityOn } from './game/abilities'
import { msUntilNextDay } from './game/date'
import { reducer, type Action } from './game/state'
import { load, save } from './game/storage'
import type { GameState } from './game/types'

interface GameContextValue {
  state: GameState
  dispatch: (action: Action) => void
}

const GameContext = createContext<GameContextValue | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => load())

  useEffect(() => {
    save(state)
  }, [state])

  // Move to a new date on its own, and again whenever the app comes back into
  // view: a phone that slept through midnight never fired the timer.
  useEffect(() => {
    let timer = 0
    const tick = () => {
      dispatch({ type: 'tick', now: Date.now() })
      window.clearTimeout(timer)
      timer = window.setTimeout(tick, msUntilNextDay(Date.now()) + 1000)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }
    tick()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', state.settings.reduceMotion)
  }, [state.settings.reduceMotion])

  const interest = abilityOn(state, 'interest') ? state.interest : null
  useEffect(() => {
    if (interest) document.documentElement.dataset.interest = interest
    else delete document.documentElement.dataset.interest
  }, [interest])

  const value = useMemo(() => ({ state, dispatch }), [state])

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

export function useGame(): GameContextValue {
  const context = useContext(GameContext)
  if (!context) throw new Error('useGame must be used inside a GameProvider')
  return context
}
