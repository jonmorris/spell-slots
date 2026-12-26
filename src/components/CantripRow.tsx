import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { castLimit, timesCast } from '../game/state'
import type { CantripRecord } from '../game/types'
import { useGame } from '../store'
import { CheckIcon, PlusIcon } from '../ui/icons'
import { CantripPicture } from './CantripPicture'

/**
 * A picture for each cast, hidden while the owner decides how they should look. Off, a
 * cantrip has a plain count and a small flash. See DECISIONS.md, "A picture for each cast".
 */
const PICTURES_SHOWN: boolean = false

/** Several taps in a row are read out as one count, once they stop. */
const READ_AFTER = 700

/** What a screen reader hears after a tap. The count is only shown, and later casts give no XP to announce. */
function useSpokenCount(times: number) {
  const [spoken, setSpoken] = useState('')
  const last = useRef(times)
  useEffect(() => {
    if (times === last.current) return
    const id = window.setTimeout(() => {
      last.current = times
      setSpoken(times === 0 ? 'Not cast' : times === 1 ? 'Cast once today' : `Cast ${times} times today`)
    }, READ_AFTER)
    return () => window.clearTimeout(id)
  }, [times])
  return spoken
}

/** A cantrip on Today. */
export function CantripRow({ cantrip: c }: { cantrip: CantripRecord }) {
  const { state, dispatch } = useGame()
  return (
    <CantripTally
      id={c.cantripId}
      name={c.name}
      done={c.done}
      times={timesCast(c)}
      limit={castLimit(state, c.cantripId)}
      onCast={() => dispatch({ type: 'toggleCantrip', cantripId: c.cantripId })}
      onUndo={() => dispatch({ type: 'uncastCantrip', cantripId: c.cantripId })}
    />
  )
}

interface CantripTallyProps {
  id: string
  name: string
  done: boolean
  times: number
  limit: number
  onCast: () => void
  onUndo: () => void
}

/** The row itself, which setup also uses for practice. One that can be cast again counts up with each tap, until it is done for the day. */
export function CantripTally({ id, name, done, times, limit, onCast, onUndo }: CantripTallyProps) {
  const spoken = useSpokenCount(times)

  /** Pictures from here on arrived while this was open, so they move. The rest are just there. */
  const settled = useRef(times)
  settled.current = Math.min(settled.current, times)
  const picture = (i: number) => (
    <span className={['cantrip-picture', i < times ? 'on' : '', i < times && i >= settled.current ? 'fresh' : ''].filter(Boolean).join(' ')} key={i}>
      <CantripPicture id={id} />
    </span>
  )
  /** Counts casts here, so each gives a small flash and opening the page gives none. */
  const [flash, setFlash] = useState(0)
  const spark = flash && !PICTURES_SHOWN ? <span className="flash" aria-hidden="true" key={flash} /> : null
  const cast = () => {
    setFlash(limit === 1 && done ? 0 : flash + 1)
    onCast()
  }

  if (limit === 1)
    return (
      <div className={done ? 'cantrip done' : 'cantrip'}>
        <button className="cantrip-main" aria-pressed={done} onClick={cast}>
          <span className="cantrip-box">{done ? <CheckIcon /> : null}{spark}</span>
          <span className="cantrip-name">{name}</span>
          {/* Cast several times, then set to once a day. A tap takes one back. */}
          {times > 1 ? <span className="cantrip-times">{times} today</span> : null}
          {PICTURES_SHOWN ? picture(0) : null}
        </button>
      </div>
    )

  const finished = times >= limit
  const most = Math.max(limit, times)
  return (
    <div className={['cantrip', finished ? '' : 'repeats', times > 0 ? 'done' : ''].filter(Boolean).join(' ')}>
      {/* Not `disabled`, which would drop the focus of someone using a keyboard. */}
      <button className="cantrip-main" aria-disabled={finished} onClick={finished ? undefined : cast}>
        <span className="cantrip-box">{finished ? <CheckIcon /> : <PlusIcon />}{spark}</span>
        {PICTURES_SHOWN ? (
          <span className="cantrip-body">
            <span className="cantrip-name">{name}</span>
            <span className="cantrip-tally">
              <span className="cantrip-pictures" style={{ '--most': most } as CSSProperties}>
                {Array.from({ length: most }, (_, i) => picture(i))}
              </span>
              <span className="cantrip-times">{times > 0 ? `${times} today` : null}</span>
            </span>
          </span>
        ) : (
          <>
            <span className="cantrip-name">{name}</span>
            <span className={times > 0 ? 'cantrip-times' : 'cantrip-times unseen'}>{times} today</span>
          </>
        )}
      </button>
      {/* Its place is kept while there is nothing to undo, so the first tap moves nothing. The count above does the same. */}
      <button
        className="cantrip-undo"
        style={times > 0 ? undefined : { visibility: 'hidden' }}
        aria-label={`Undo one: ${name}`}
        onClick={() => {
          setFlash(0)
          onUndo()
        }}
      >
        Undo
      </button>
      <span className="sr-only" aria-live="polite">{spoken}</span>
    </div>
  )
}
