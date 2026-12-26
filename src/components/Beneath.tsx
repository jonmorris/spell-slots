import { useEffect, useRef, useState } from 'react'

/** How tall a creature is, in pixels. The styles use the same height. */
const HEIGHT = 72
/** Reaching the end of a page often goes a little too far, and that shouldn't count. */
const SLACK = 24
/** How far up a creature has to come before it wakes. */
const AWAKE = 56

/** How far the page lifts for a finger that has gone this far past its end. It gets stiffer. */
const lift = (past: number) => (past <= SLACK ? 0 : 84 * (1 - Math.exp((SLACK - past) / 110)))

/**
 * Something living under the page. Pulling up past the end lifts the page and it peeks
 * out from behind the tab bar. A longer pull wakes it, and letting go sends it back.
 * It is only for fun: it gives nothing, says nothing and is hidden from screen readers.
 */
export function Beneath() {
  const [who, setWho] = useState(() => Math.floor(Math.random() * CREATURES.length))
  const den = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = document.documentElement
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    let from: { x: number; y: number } | null = null
    // Where the finger was when the page ran out.
    let end: number | null = null
    let up = 0

    const show = (px: number) => {
      const page = document.querySelector('main')!
      const creature = den.current!.firstElementChild as SVGElement
      page.style.translate = px ? `0 ${-px}px` : ''
      creature.style.translate = px ? `0 ${HEIGHT - Math.min(px, HEIGHT)}px` : ''
      den.current!.classList.toggle('awake', px >= AWAKE)
      up = px
    }

    const letGo = () => {
      from = end = null
      root.classList.remove('pulling-up')
      if (!up) return
      const page = document.querySelector('main')!
      const creature = den.current!.firstElementChild!
      const timing = { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      page.animate([{ translate: `0 ${-up}px` }, { translate: '0 0' }], timing)
      const sinking = creature.animate([{ translate: `0 ${HEIGHT - Math.min(up, HEIGHT)}px` }, { translate: `0 ${HEIGHT}px` }], timing)
      sinking.onfinish = () => setWho((n) => (up ? n : (n + 1) % CREATURES.length))
      show(0)
    }

    const start = (e: TouchEvent) => {
      letGo()
      const still = calm.matches || root.classList.contains('reduce-motion')
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.01
      if (e.touches.length > 1 || still || zoomed || document.querySelector('dialog[open]')) return
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY }
    }

    const move = (e: TouchEvent) => {
      if (!from) return
      const { clientX: x, clientY: y } = e.touches[0]
      if (!root.classList.contains('pulling-up') && end === null) {
        // The first movement says what the finger is doing. Sideways belongs to the grid.
        if (Math.abs(x - from.x) > Math.abs(y - from.y)) return letGo()
        // Set only for a finger going up, so pulling down from the top still refreshes.
        if (y < from.y) root.classList.add('pulling-up')
      }
      const atEnd = window.scrollY + window.innerHeight >= root.scrollHeight - 2
      if (!atEnd) {
        end = null
        if (up) letGo()
        return
      }
      end ??= y
      show(lift(end - y))
    }

    // Passive, so they can never hold up ordinary scrolling.
    const passive = { passive: true }
    window.addEventListener('touchstart', start, passive)
    window.addEventListener('touchmove', move, passive)
    window.addEventListener('touchend', letGo, passive)
    window.addEventListener('touchcancel', letGo, passive)
    return () => {
      letGo()
      window.removeEventListener('touchstart', start)
      window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', letGo)
      window.removeEventListener('touchcancel', letGo)
    }
  }, [])

  const Creature = CREATURES[who]
  return (
    <div className="beneath" ref={den} aria-hidden="true">
      <svg viewBox="0 0 120 72"><Creature /></svg>
    </div>
  )
}

function Dragon() {
  return (
    <>
      <path fill="#f5c26b" d="M37 32C27 26 23 15 26 4c5 10 13 14 22 18zM83 32c10-6 14-17 11-28-5 10-13 14-22 18z" />
      <path fill="#54409a" d="M31 50 12 40l7 14-9 6 20 8zM89 50l19-10-7 14 9 6-20 8zM54 20l6-12 6 12z" />
      <path fill="#7c4fe0" d="M27 72c-2-32 10-54 33-54s35 22 33 54z" />
      <path fill="#9a78ea" d="M36 72c0-13 9-20 24-20s24 7 24 20z" />
      <path fill="#35246b" d="M50 60a2 3 0 1 0 .1 0zM70 60a2 3 0 1 0 .1 0z" />
      <path className="asleep" fill="none" stroke="#14111f" strokeWidth="2.5" strokeLinecap="round" d="M39 42q6 5 12 0M69 42q6 5 12 0" />
      <g className="waking">
        <path fill="#f5c26b" d="M45 34a7 7 0 1 0 .1 0zM75 34a7 7 0 1 0 .1 0z" />
        <path fill="#14111f" d="M45 35.5a2 5.5 0 1 0 .1 0zM75 35.5a2 5.5 0 1 0 .1 0z" />
        <path fill="#aca4c4" d="M22 28a5 5 0 1 0 .1 0zM14 19a3.5 3.5 0 1 0 .1 0zM20 12a2 2 0 1 0 .1 0z" />
      </g>
    </>
  )
}

function Cat() {
  return (
    <>
      <path fill="#54409a" d="M32 72 27 20l18 16h30l18-16-5 52z" />
      <path fill="#f472b6" d="m31.5 29 8 8-7 5zM88.5 29l-8 8 7 5z" />
      <path fill="#7c4fe0" d="M42 38C48 24 54 10 70 2c-2 8 4 24 8 36z" />
      <path fill="#7c4fe0" d="M38 38c0-6 44-6 44 0s-44 6-44 0z" />
      <path fill="#f5c26b" d="m60 19 2 4.5 5 .5-3.7 3.3 1 4.9-4.3-2.5-4.3 2.5 1-4.9L53 24l5-.5z" />
      <path fill="#f0edf9" d="M57.5 60h5L60 63z" />
      <path fill="none" stroke="#aca4c4" strokeWidth="1.5" strokeLinecap="round" d="M44 61 24 58M44 65l-19 3M76 61l20-3M76 65l19 3" />
      <path className="asleep" fill="none" stroke="#14111f" strokeWidth="2.5" strokeLinecap="round" d="M42 53q5 4 10 0M68 53q5 4 10 0" />
      <g className="waking">
        <path fill="#f5c26b" d="M47 47a6 6 0 1 0 .1 0zM73 47a6 6 0 1 0 .1 0z" />
        <path fill="#14111f" d="M47 48.5a2.5 4.5 0 1 0 .1 0zM73 48.5a2.5 4.5 0 1 0 .1 0z" />
        <path fill="#54409a" d="M97 72V54a8 8 0 0 1 16 0v18z" />
        <path fill="#f472b6" d="M105 55a3.5 3 0 1 0 .1 0z" />
      </g>
    </>
  )
}

function Mimic() {
  return (
    <>
      <g className="waking">
        <path fill="#14111f" d="M26 24h68v26H26z" />
        <path fill="#f5c26b" d="M48 33a5.5 5.5 0 1 0 .1 0zM72 33a5.5 5.5 0 1 0 .1 0z" />
        <path fill="#14111f" d="M49 36a2.5 2.5 0 1 0 .1 0zM71 36a2.5 2.5 0 1 0 .1 0z" />
      </g>
      <g className="lid">
        <path fill="#7c4fe0" d="M22 44V36c0-10 8-16 18-16h40c10 0 18 6 18 16v8z" />
        <path fill="#f5c26b" d="M22 40h76v5H22zM34 20.8 40 20v20h-6zM80 20l6 .8V40h-6z" />
        <path className="waking" fill="#f0edf9" d="m27 45 3 5 3-5zM39 45l3 5 3-5zM51 45l3 5 3-5zM63 45l3 5 3-5zM75 45l3 5 3-5zM87 45l3 5 3-5z" />
      </g>
      <path fill="#54409a" d="M24 46h72v26H24z" />
      <path fill="#f5c26b" d="M34 46h6v26h-6zM80 46h6v26h-6z" />
      <path className="asleep" fill="#f5c26b" d="M53 42h14v14H53z" />
      <path className="asleep" fill="#14111f" d="M60 46a2.5 2.5 0 0 1 1.2 4.7V54h-2.4v-3.3A2.5 2.5 0 0 1 60 46z" />
      <path className="waking" fill="#f472b6" d="M50 46h20v14a10 9 0 0 1-20 0z" />
    </>
  )
}

const CREATURES = [Dragon, Cat, Mimic]
