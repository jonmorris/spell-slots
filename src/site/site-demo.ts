/** The three spells on the first page, which can be held to cast like the ones in the app. */

/** As long as in the app: HOLD_MS in src/ui/useHold.ts. */
const HOLD_MS = 450
/** A finger that goes further than this is scrolling, in pixels. */
const SLIP = 10

const slots = [...document.querySelectorAll<HTMLButtonElement>('.demo-slot')]
const say = document.querySelector<HTMLElement>('.demo-say')!
const again = document.querySelector<HTMLButtonElement>('.demo-again')!
const isCast = (slot: HTMLButtonElement) => slot.getAttribute('aria-pressed') === 'true'

function show(slot: HTMLButtonElement, cast: boolean) {
  slot.setAttribute('aria-pressed', String(cast))
  const left = slots.filter((s) => !isCast(s)).length
  say.textContent =
    left === 0 ? 'Done. Take a long rest.'
    : left === slots.length ? 'Pretend you’ve done one of these. Press and hold its circle.'
    : `${left} to go`
  again.hidden = left > 0
}

for (const slot of slots) {
  let timer = 0
  let from: PointerEvent | null = null
  /** The press already did something, so the click that follows it must not. */
  let counted = false
  const stop = () => {
    clearTimeout(timer)
    from = null
    slot.classList.remove('charging')
  }

  slot.addEventListener('pointerdown', (e) => {
    // A second finger is a pinch, not a hold.
    if (!e.isPrimary) return stop()
    counted = false
    if (isCast(slot) || e.button !== 0 || e.ctrlKey) return
    from = e
    slot.classList.add('charging')
    timer = window.setTimeout(() => {
      counted = true
      stop()
      show(slot, true)
    }, HOLD_MS)
  })
  slot.addEventListener('pointermove', (e) => {
    if (from && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > SLIP) stop()
  })
  for (const end of ['pointerup', 'pointercancel', 'pointerleave']) slot.addEventListener(end, stop)
  slot.addEventListener('contextmenu', (e) => { if (from) e.preventDefault() })
  slot.addEventListener('click', (e) => {
    // Keyboards and screen readers use one normal press, which has no count.
    const assisted = e.detail === 0
    if (counted && !assisted) counted = false
    else if (isCast(slot)) show(slot, false)
    else if (assisted) show(slot, true)
    else say.textContent = 'Hold it a little longer.'
  })
}

again.addEventListener('click', () => {
  slots[0].focus({ preventScroll: true })
  for (const slot of slots) show(slot, false)
})

document.querySelector('.demo')!.classList.add('works')
