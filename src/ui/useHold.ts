import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'

/** How long to hold, in milliseconds. Under the half second at which a phone starts its own long press. */
export const HOLD_MS = 450
/** A finger that goes further than this is scrolling or pulling, in pixels. */
const SLIP = 10

/**
 * Whether a press was made by a screen reader and not a finger. They send a press with no
 * size, or no pressure, and nobody using one should have to hold.
 */
const isAssisted = (e: PointerEvent) =>
  (e.width === 0 && e.height === 0 && !/Android/i.test(navigator.userAgent)) ||
  (e.pointerType === 'mouse' && e.width === 1 && e.height === 1 && e.pressure === 0)

interface HoldOptions {
  /** Off, every press counts at once. */
  needed: boolean
  onDone: () => void
  /** A press that was let go too early. */
  onShort: () => void
}

/**
 * A button that has to be held. Letting go early, sliding away or scrolling cancels it.
 * Keyboards and screen readers use one normal press.
 */
export function useHold({ needed, onDone, onShort }: HoldOptions) {
  const [charging, setCharging] = useState(false)
  const timer = useRef(0)
  const from = useRef<{ x: number; y: number } | null>(null)
  const assisted = useRef(false)
  /** The hold already counted, so the click that follows letting go must not. */
  const counted = useRef(false)
  const done = useRef(onDone)
  done.current = onDone

  const stop = () => {
    window.clearTimeout(timer.current)
    from.current = null
    setCharging(false)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return {
    charging,
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        // A second finger is a pinch, not a hold.
        if (!e.isPrimary) return stop()
        counted.current = false
        assisted.current = isAssisted(e)
        if (!needed || assisted.current || e.button !== 0 || e.ctrlKey) return
        from.current = { x: e.clientX, y: e.clientY }
        setCharging(true)
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => {
          counted.current = true
          setCharging(false)
          done.current()
        }, HOLD_MS)
      },
      onPointerMove: (e: PointerEvent) => {
        if (from.current && Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) > SLIP) stop()
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onPointerLeave: stop,
      // The phone's own long-press menu would take over from the hold.
      onContextMenu: (e: MouseEvent) => {
        if (from.current) e.preventDefault()
      },
      onClick: (e: MouseEvent) => {
        // A click that no pointer made, from a keyboard or a screen reader, has no count.
        const assistedClick = assisted.current || e.detail === 0
        if (counted.current && !assistedClick) counted.current = false
        else if (needed && !assistedClick) onShort()
        else onDone()
      },
    },
  }
}
