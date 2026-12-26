import { useEffect, useRef, useState } from 'react'
import { milestoneReached, milestoneText } from '../game/milestones'
import { levelReady } from '../game/state'
import { useGame } from '../store'

/** How long the amount stays up. The animation in styles.css is as long. */
const SHOWN = 1400

/** Several things ticked in a row are read out as one amount, once they stop. */
const READ_AFTER = 900

interface Shown {
  n: number
  xp: number
  left: number
  top: number
}

/** On the top edge of what was tapped or, if that has gone, over the XP bar beside the rank. */
function placeBy(tapped: Element | null): { left: number; top: number } | null {
  const there = tapped?.isConnected
  const box = (there ? tapped : document.querySelector('.topbar-title'))?.getBoundingClientRect()
  if (!box) return null
  return { left: box.right + window.scrollX - 8, top: (there ? box.top : box.top + box.height / 2) + window.scrollY }
}

/**
 * The XP something gave, by what was tapped. It lies over the page, so nothing moves.
 * XP taken back by an undo shows nothing, only takes the amount away if it is still up.
 */
export function XpGain() {
  const { state, gained } = useGame()
  const [shown, setShown] = useState<Shown | null>(null)
  const [spoken, setSpoken] = useState('')
  const tapped = useRef<Element | null>(null)
  const seen = useRef(gained.n)
  const toShow = useRef(0)
  const toRead = useRef(0)
  const cheer = useRef('')
  // Said with the amount, so a level or milestone that waits is heard without a second interruption.
  const ready = useRef('')
  const milestone = milestoneReached(state)
  ready.current = `${milestone ? `. ${milestoneText(milestone).title}` : ''}${levelReady(state) ? `. You reached level ${state.level + 1}` : ''}`

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const button = e.target instanceof Element ? e.target.closest('button') : null
      // A quest's box is at the left edge, where the amount would be cut off, so it goes by the end of the line.
      tapped.current = button?.closest('.quest-line') ?? button
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  useEffect(() => {
    if (gained.n === seen.current) return
    seen.current = gained.n
    toShow.current = Math.max(0, toShow.current + gained.xp)
    toRead.current = Math.max(0, toRead.current + gained.xp)
    if (gained.cheer) cheer.current = `. ${gained.cheer}`
    if (gained.xp < 0) {
      cheer.current = ''
      setShown(null)
    }
  }, [gained])

  // An open pop-up covers the page and silences it for a screen reader, so both wait for it to close.
  useEffect(() => {
    let timer = 0
    const show = () => {
      if (toShow.current === 0) return
      if (document.querySelector('dialog[open]')) {
        timer = window.setTimeout(show, 150)
        return
      }
      const place = placeBy(tapped.current)
      if (place) setShown({ n: gained.n, xp: toShow.current, ...place })
      toShow.current = 0
    }
    show()
    return () => window.clearTimeout(timer)
  }, [gained])

  useEffect(() => {
    let timer = 0
    const read = () => {
      if (toRead.current === 0) return
      if (document.querySelector('dialog[open]')) {
        timer = window.setTimeout(read, 150)
        return
      }
      setSpoken(`+${toRead.current} XP${cheer.current}${ready.current}`)
      cheer.current = ''
      toRead.current = 0
    }
    timer = window.setTimeout(read, READ_AFTER)
    return () => window.clearTimeout(timer)
  }, [gained])

  useEffect(() => {
    if (!shown) return
    const timer = window.setTimeout(() => setShown(null), SHOWN)
    return () => window.clearTimeout(timer)
  }, [shown])

  // Emptied, so the same amount is read out again the next time.
  useEffect(() => {
    if (!spoken) return
    const timer = window.setTimeout(() => setSpoken(''), 2000)
    return () => window.clearTimeout(timer)
  }, [spoken])

  return (
    <>
      <div className="sr-only" role="status">{spoken}</div>
      {shown ? (
        <div className="xp-gain" key={shown.n} style={{ left: shown.left, top: shown.top }} aria-hidden="true">
          +{shown.xp} XP
        </div>
      ) : null}
    </>
  )
}
