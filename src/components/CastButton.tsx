import { useEffect, useState, type ReactNode } from 'react'
import type { GameState, Item } from '../game/types'
import { useGame } from '../store'
import { playCharge } from '../ui/sound'
import { useHold } from '../ui/useHold'
import { Keep } from '../ui/Still'
import { Emblem } from './Emblem'
import { Orb } from './Orb'

/** How long a row says to hold it, after a tap that wasn't held. */
const TELL_MS = 2500

interface CastButtonProps {
  item: Item
  meta: ReactNode
  /** The signature spell's emblem, in place of the orb. */
  emblem?: number
  /** Asks something before it casts, so there is nothing to hold for. */
  asksFirst?: boolean
  onPress: () => void
  /** A tap that should have been held. */
  onShort: () => void
}

/** A prepared spell or ward. Held to cast it, and tapped to take that back. */
export function CastButton({ item, meta, emblem, asksFirst, onPress, onShort }: CastButtonProps) {
  const { state } = useGame()
  const [telling, setTelling] = useState(0)
  const [flash, setFlash] = useState(false)
  const { charging, handlers } = useHold({
    needed: state.settings.holdToCast && !item.done && !asksFirst,
    onDone: () => {
      setFlash(!item.done)
      setTelling(0)
      onPress()
    },
    onShort: () => {
      setTelling((n) => n + 1)
      onShort()
    },
  })

  useEffect(() => {
    if (!telling) return
    const id = window.setTimeout(() => setTelling(0), TELL_MS)
    return () => window.clearTimeout(id)
  }, [telling])

  const { sound } = state.settings
  useEffect(() => (charging && sound ? playCharge() : undefined), [charging, sound])

  return (
    <button className={charging ? 'slot-main charging' : 'slot-main'} aria-pressed={item.done} {...handlers}>
      <span className={item.ward ? 'cast-mark is-ward' : 'cast-mark'}>
        {emblem === undefined ? <Orb state={item.done ? 'spent' : 'ready'} ward={item.ward} /> : <Emblem art={emblem} />}
        {item.done && flash ? <span className="flash" aria-hidden="true" /> : null}
      </span>
      <span className="slot-body">
        <span className="slot-name">{item.name}</span>
        <span className="slot-meta">
          {/* Kept in place while hidden, so a line that wraps doesn't change the row's height. */}
          <span className={telling ? 'covered' : undefined}>{meta}</span>
          {telling ? <b>{item.ward ? 'Hold to mark it' : 'Hold to cast'}</b> : null}
        </span>
      </span>
    </button>
  )
}

export const offersTap = (state: GameState, shorts: number) => state.settings.holdToCast && shorts >= 2

/** Offers a tap to anyone who has let go too early twice, because some people can't hold. */
export function HoldOffer({ shorts }: { shorts: number }) {
  const { state, dispatch } = useGame()
  return (
    // Always here, so screen readers notice when it fills.
    <div aria-live="polite">
      <Keep>{offersTap(state, shorts) ? (
        <div className="card hold-offer">
          <p className="section-note">Would you rather tap? You can go back to holding in Settings.</p>
          <button className="btn small" onClick={() => dispatch({ type: 'setHoldToCast', value: false })}>
            Switch to tapping
          </button>
        </div>
      ) : null}</Keep>
    </div>
  )
}
