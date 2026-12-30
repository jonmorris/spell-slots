import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import { abilityOn } from './game/abilities'
import { msUntilNextDay } from './game/date'
import { momentOf, type Moment } from './game/moments'
import { getDay, levelReady, reducer, xpChange, type Action } from './game/state'
import { changedElsewhere, load, save } from './game/storage'
import type { GameState } from './game/types'
import { keepInStep } from './remind'
import { playFor, readySound } from './ui/sound'
import { vibrateFor } from './ui/vibrate'

/** The last XP given, or taken back when it is below 0. `n` tells two of the same amount apart. */
export interface XpGained {
  n: number
  xp: number
  /** The kind word that came with it, to be read out along with the amount. */
  cheer?: string
}

interface GameContextValue {
  state: GameState
  gained: XpGained
  /** Counts the times the XP bar has filled up since the app was opened. */
  filled: number
  dispatch: (action: Action) => void
}

interface Played {
  state: GameState
  gained: XpGained
  filled: number
  /** The last moment worth a buzz or a sound. A new object each time, so two of the same kind both count. */
  moment: { kind: Moment } | null
}

/** Plays an action, and notes the XP it gave. Bringing in a backup isn't earning what is in it. */
function play(before: Played, action: Action): Played {
  const state = reducer(before.state, action)
  if (state === before.state) return before
  const xp = action.type === 'replaceState' ? 0 : xpChange(before.state, state)
  const cheer = action.type === 'toggleItem' ? getDay(state, state.today).items.find((i) => i.id === action.itemId)?.cheer : undefined
  const kind = momentOf(before.state, action, state)
  return {
    state,
    gained: xp === 0 ? before.gained : { n: before.gained.n + 1, xp, cheer },
    filled: before.filled + (action.type !== 'replaceState' && levelReady(state) && !levelReady(before.state) ? 1 : 0),
    moment: kind ? { kind } : before.moment,
  }
}

const GameContext = createContext<GameContextValue | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const [{ state, gained, filled, moment }, dispatch] = useReducer(play, undefined, () => ({ state: load(), gained: { n: 0, xp: 0 }, filled: 0, moment: null }))

  useEffect(() => {
    save(state)
  }, [state])

  // Again once it is back online, in case the server couldn't be told.
  useEffect(() => {
    const update = () => void keepInStep(state)
    update()
    window.addEventListener('online', update)
    return () => window.removeEventListener('online', update)
  }, [state])

  const { vibrate, sound } = state.settings
  useEffect(() => {
    if (moment && vibrate) vibrateFor(moment.kind)
    if (moment && sound) playFor(moment.kind)
    // Only a new moment, so changing a setting doesn't repeat the last one.
  }, [moment])

  useEffect(() => {
    if (!sound) return
    document.addEventListener('click', readySound, { once: true })
    return () => document.removeEventListener('click', readySound)
  }, [sound])

  // Move to a new date on its own, and again whenever the app comes back into
  // view: a phone that slept through midnight never fired the timer.
  useEffect(() => {
    let timer = 0
    const sync = () => {
      const newer = changedElsewhere()
      if (newer) dispatch({ type: 'replaceState', state: newer })
    }
    const tick = () => {
      sync()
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
    // Sent only to the other tabs, when one of them saves.
    window.addEventListener('storage', sync)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
      window.removeEventListener('storage', sync)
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

  const value = useMemo(() => ({ state, gained, filled, dispatch }), [state, gained, filled])

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

export function useGame(): GameContextValue {
  const context = useContext(GameContext)
  if (!context) throw new Error('useGame must be used inside a GameProvider')
  return context
}
