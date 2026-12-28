/** A sample day on the website. Nothing here reads or writes a player's save. */
const HOLD_MS = 450 // As in src/ui/useHold.ts.
const SLIP = 10 // A finger that moves further is scrolling.

const demo = document.querySelector<HTMLElement>('.demo')!
const choices = demo.querySelector<HTMLElement>('.demo-choices')!
const play = demo.querySelector<HTMLElement>('.demo-play')!
const title = demo.querySelector<HTMLElement>('#chosen')!
const slot = demo.querySelector<HTMLButtonElement>('.demo-slot')!
const help = demo.querySelector<HTMLElement>('#cast-help')!
const instruction = help.textContent
const progress = demo.querySelector<HTMLElement>('#progress')!
const actions = demo.querySelector<HTMLElement>('.demo-actions')!
const again = demo.querySelector<HTMLButtonElement>('.demo-again')!

let choice: HTMLButtonElement
let timer = 0
let from: PointerEvent | null = null

function stop() {
  clearTimeout(timer)
  from = null
  slot.classList.remove('charging')
}

for (const button of choices.querySelectorAll('button')) {
  button.addEventListener('click', () => {
    choice = button
    title.textContent = button.textContent
    slot.setAttribute('aria-label', `Cast ${button.textContent}`)
    choices.inert = true
    play.inert = false
    slot.focus({ preventScroll: true })
  })
}

function finish() {
  if (slot.disabled || play.inert) return
  stop()
  slot.setAttribute('aria-pressed', 'true')
  slot.disabled = true
  help.textContent = 'Done. Take a long rest.'
  progress.textContent = '1 of 1 spells cast'
  actions.inert = true
  again.hidden = false
  again.focus({ preventScroll: true })
}

function reset() {
  stop()
  play.inert = true
  slot.setAttribute('aria-pressed', 'false')
  slot.disabled = false
  help.textContent = instruction
  progress.textContent = ''
  again.hidden = true
  actions.inert = false
  choices.inert = false
  choice.focus({ preventScroll: true })
}

slot.addEventListener('pointerdown', (e) => {
  // A second finger is a pinch, not a hold.
  if (!e.isPrimary) return stop()
  if (slot.disabled || e.button !== 0 || e.ctrlKey) return
  from = e
  slot.classList.add('charging')
  timer = window.setTimeout(finish, HOLD_MS)
})
slot.addEventListener('pointermove', (e) => {
  if (from && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > SLIP) stop()
})
for (const end of ['pointerup', 'pointercancel', 'pointerleave']) slot.addEventListener(end, stop)
slot.addEventListener('contextmenu', (e) => { if (from) e.preventDefault() })
slot.addEventListener('click', (e) => {
  // Keyboards and screen readers send a click without a pointer count.
  if (e.detail === 0) finish()
  else if (!slot.disabled) help.textContent = 'Hold it a little longer.'
})
actions.querySelector('#cast')!.addEventListener('click', finish)
actions.querySelector('.demo-change')!.addEventListener('click', reset)
again.addEventListener('click', reset)
demo.classList.add('works')
