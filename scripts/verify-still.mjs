// Checks that nothing on the page moves by itself. Text that comes or goes after a tap
// must not push what was already there, so each check below taps something, then watches
// everything that was on the screen for a few seconds and compares where it is laid out.
// Folding a list open is fine, because that is what was asked for, so it isn't checked.
// Run: npm run build:preview && npm run verify:still
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const PORT = 4189
const BASE = process.env.BASE_PATH ?? '/'
const SITE = `http://localhost:${PORT}${BASE}`
const ORIGIN = `${SITE}app/`
const CHROMIUM = [process.env.CHROMIUM_PATH].find((p) => p && existsSync(p))
const KEY = 'spell-slots/v2'

/** Longer than anything that goes by itself, such as "Hold to cast". */
const WATCH = 3000

const results = []

// Not through npx, which would leave the server running when it is stopped. Its input
// stays open, because the server stops itself when that closes, and the lock is off
// so these checks can run side by side, each on a port of its own.
const server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: ['pipe', 'ignore', 'ignore'] })

async function waitForServer(attempts = 40) {
  for (let i = 0; i < attempts; i++) {
    try {
      if ((await fetch(ORIGIN)).ok) return
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview server never came up')
}

/** Runs in the page. Notes where everything is as a finger goes down, then keeps the furthest anything moved. */
function watcher() {
  // Adds up layout positions, so an animation that only draws something elsewhere isn't a move.
  const topOf = (el) => {
    let y = 0
    for (let at = el; at; at = at.offsetParent) y += at.offsetTop
    return y
  }
  let before = new Map()
  let scrolled = 0
  let running = 0
  const look = (run) => {
    if (run !== running) return
    for (const [el, top] of before) {
      if (!el.isConnected || el.offsetParent === null) continue
      const by = topOf(el) - top
      if (Math.abs(by) > Math.abs(window.moved.by)) window.moved = { by, what: (el.innerText || el.className).trim().split('\n')[0].slice(0, 50) }
    }
    const by = Math.round(scrolled - window.scrollY)
    if (Math.abs(by) > Math.abs(window.moved.by)) window.moved = { by, what: 'the whole page, scrolled' }
    requestAnimationFrame(() => look(run))
  }
  window.moved = { by: 0, what: '' }
  document.addEventListener('pointerdown', () => {
    // Behind a pop-up the page can sort itself out unseen.
    const seen = document.querySelector('dialog[open]') ? 'dialog[open] *' : 'header *, main *, nav *'
    before = new Map([...document.querySelectorAll(seen)]
      // What lies over the end of the page can come and go there. It pushes nothing.
      .filter((el) => el instanceof HTMLElement && el.offsetParent !== null && !el.closest('.notes'))
      .map((el) => [el, topOf(el)]))
    scrolled = window.scrollY
    window.moved = { by: 0, what: '' }
    look(++running)
  }, true)
}

const date = (ago) => {
  const d = new Date()
  d.setDate(d.getDate() - ago)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}
const TODAY = date(0)
const spell = (id, name, more = {}) => ({ id, name, catalogId: null, notes: '', createdAt: 0, ...more })
const item = (id, name, more = {}) => ({ id: `i-${id}`, spellId: id, name, cue: '', target: null, tier: null, done: false, doneAt: null, ...more })

const NAMES = ['Call the dentist', 'Sort the kitchen drawer', 'Write to grandma', 'Fix the bike', 'Plan the week', 'Mend the coat']

/** Someone with three slots filled, and `past` earlier days of one spell each. */
function save({ past = 0, level = 5, today = {}, spells = [], ...more } = {}) {
  const days = Object.fromEntries(Array.from({ length: past }, (_, i) => [
    date(i + 1), { date: date(i + 1), items: [item('s0', NAMES[0], { id: `p${i}`, done: true })], cantrips: [], extras: [] },
  ]))
  return {
    version: 2, onboarded: true, today: TODAY, enrolledOn: date(Math.max(1, past)), xp: 1200, level, seenLevel: level,
    spells: [...NAMES.map((n, i) => spell(`s${i}`, n)), ...spells],
    days: {
      ...days,
      [TODAY]: { date: TODAY, items: [item('s0', NAMES[0], { cue: 'After lunch at the desk, before the meeting' }), item('s1', NAMES[1]), item('s2', NAMES[2])], cantrips: [], extras: [], ...today },
    },
    cantrips: [], savedCantrips: [], milestones: { spells: 0, days: 0 },
    ...more,
  }
}

let browser

/** Opens the app on a save and lets a run tap through it. */
async function open(name, state, run, width) {
  const context = await browser.newContext({ viewport: { width, height: 740 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(6000)
  await page.addInitScript(watcher)
  const button = (label) => page.getByRole('button', { name: label, exact: typeof label === 'string' }).first()
  const touch = async (spot, ms) => {
    await spot.scrollIntoViewIfNeeded()
    const { x, y, width: w, height: h } = await spot.boundingBox()
    const finger = await context.newCDPSession(page)
    await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + w / 2, y: y + h / 2 }] })
    await page.waitForTimeout(ms)
    await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await finger.detach()
  }
  const watch = async (what, act, wait) => {
    await act()
    await page.waitForTimeout(wait)
    const { by, what: moved } = await page.evaluate(() => window.moved)
    results.push([`${width}px, ${name}: ${what}`, Math.abs(by) <= 1, `${moved} moved ${Math.round(by)}px`])
  }
  const me = {
    page,
    button,
    watch,
    /** A tap or hold that isn't checked, to get somewhere. */
    tap: (label) => button(label).tap(),
    touch: (label) => touch(button(label), 600),
    still: (what, label, { hold = false, wait = 400 } = {}) => watch(what, () => touch(button(label), hold ? 600 : 40), wait),
    flips: (what, label, wait = 400) => watch(what, () => touch(page.getByRole('switch', { name: label }), 40), wait),
    section: (label) => page.getByRole('navigation').getByRole('button', { name: label }).tap(),
  }
  try {
    await page.goto(ORIGIN, { waitUntil: 'load' })
    if (state) {
      await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(state)])
      await page.reload({ waitUntil: 'load' })
    }
    await run(me)
  } catch (e) {
    results.push([`${width}px, ${name}: gets to the end`, false, e.message.split('\n')[0]])
  }
  await context.close()
}

const cantrips = (...ids) => ({ cantrips: ids.map((id) => ({ cantripId: id, option: null, startsOn: date(1), endsOn: null })), savedCantrips: ids })

const RUNS = [
  ['a first cast', save(), async ({ still, touch, tap }) => {
    await still('a tap that should be held', /^Call the dentist/, { wait: WATCH })
    await still('a second one, which offers a tap instead', /^Call the dentist/, { wait: WATCH })
    await still('the first cast', /^Call the dentist/, { hold: true, wait: WATCH })
    await still('taking it back', /^Call the dentist/)
    await touch(/^Call the dentist/)
    await touch(/^Sort the kitchen drawer/)
    await still('the last cast of the day', /^Write to grandma/, { hold: true })
    await tap('Tomorrow')
  }],
  ['a milestone', save({ past: 9, level: 20, ...cantrips('floss', 'water', 'plant', 'stretch-1', 'no-phone', 'bed') }), async ({ page, button, still }) => {
    await still('a cast that reaches one', /^Call the dentist/, { hold: true })
    const under = page.locator('.cantrip-main').last()
    const lies = async () => [await button('Close milestone').boundingBox(), await under.boundingBox()]
    const [at, from] = await lies()
    await page.evaluate((by) => window.scrollBy(0, by), from.y - at.y)
    const [note, row] = await lies()
    const width = page.viewportSize().width
    results.push([`${width}px, a milestone: it lies over the last cantrip`, row.y < note.y + note.height && note.y < row.y + row.height, JSON.stringify([note, row])])
    await still('closing it', 'Close milestone')
    await still('tapping what it lay over', await under.locator('.cantrip-name').textContent().then((name) => new RegExp(name)))
    results.push([`${width}px, a milestone: its empty place lets a tap through`, (await under.getAttribute('aria-pressed')) === 'true', 'the tap was lost'])
  }],
  ['a harder spell', { ...save(), spells: [...save().spells, spell('walk', 'Walk 10 minutes', { catalogId: 'walk' })], days: {
    ...Object.fromEntries([1, 2, 3, 4].map((ago) => [date(ago), { date: date(ago), items: [item('walk', 'Walk 10 minutes', { done: true })], cantrips: [], extras: [] }])),
    [TODAY]: { date: TODAY, items: [item('walk', 'Walk 10 minutes'), item('s1', NAMES[1])], cantrips: [], extras: [] },
  } }, async ({ button, still }) => {
    await still('the cast that earns it', /^Walk 10 minutes/, { hold: true })
    await button('See it').waitFor()
  }],
  ['a ward', save({ today: { items: [item('w', 'No alcohol', { ward: true }), item('s1', NAMES[1])] }, spells: [spell('w', 'No alcohol', { ward: true })] }), async ({ still }) => {
    await still('marking it held', /^No alcohol/, { hold: true })
  }],
  ['yesterday’s ward', save({ spells: [spell('w', 'No alcohol after dinner', { ward: true })] , past: 0 }), async ({ page, still }) => {
    await page.evaluate(([key, day, ward]) => {
      const s = JSON.parse(localStorage.getItem(key))
      s.days[day] = { date: day, items: [ward], cantrips: [], extras: [] }
      localStorage.setItem(key, JSON.stringify(s))
    }, [KEY, date(1), item('w', 'No alcohol after dinner', { ward: true })])
    await page.reload({ waitUntil: 'load' })
    await still('marking it held', /^No alcohol/, { hold: true })
  }],
  ['cantrips', save(cantrips('floss', 'bed')), async ({ still }) => {
    await still('casting a cantrip', /^Make the bed/)
    await still('casting one with a count', /^Floss/)
  }],
  ['the Spellbook', save({ today: { items: [item('s0', NAMES[0])] }, level: 5 }), async ({ page, still, section, tap }) => {
    await section('Spellbook')
    await still('preparing one with room left', 'Prepare Sort the kitchen drawer for today')
    await still('preparing another', 'Prepare Plan the week for today')
    await still('and another', 'Prepare Fix the bike for today')
    await tap('Cantrips')
    await page.locator('summary', { hasText: 'Mind' }).tap()
    await still('adding a cantrip', /^Add Read one page/)
  }],
  ['a level reached', save({ xp: 690 }), async ({ page, still }) => {
    const bar = () => page.locator('.xp-meter').boundingBox()
    const before = await bar()
    await still('filling the XP bar', /^Call the dentist/, { hold: true, wait: 2200 })
    const after = await bar()
    results.push(['filling the XP bar leaves it where it was', ['x', 'y', 'width'].every((k) => Math.abs(before[k] - after[k]) < 1), JSON.stringify([before, after])])
    await still('opening the XP log while a level waits', 'XP log')
    await page.keyboard.press('Escape')
    await still('the Level up button', 'Level up')
    await page.getByRole('button', { name: 'Continue' }).tap()
    await page.waitForTimeout(400)
    const next = await bar()
    results.push(['and so does claiming the level', next.y === before.y && next.width === before.width, JSON.stringify([before, next])])
  }],
  ['the Spellbook with today cast', save({ level: 5, preferredLimit: 2, today: { items: [item('s0', NAMES[0], { done: true }), item('s1', NAMES[1], { done: true })] } }), async ({ still, section }) => {
    await section('Spellbook')
    await still('preparing one for tomorrow', 'Prepare Fix the bike for tomorrow')
    await still('filling tomorrow', 'Prepare Plan the week for tomorrow')
  }],
  ['a challenge', save({ level: 13, abilities: { challenges: 'on' } }), async ({ page, still, section, tap }) => {
    await section('Spellbook')
    await tap('New challenge')
    await tap(/^Start Fifty/)
    await still('starting one', /^Call the dentist/)
    await page.getByRole('button', { name: /^Leave Fifty/ }).waitFor()
  }],
  ['cantrips done today', save({ ...cantrips('floss', 'bed'), today: { cantrips: [{ cantripId: 'floss', name: 'Floss', done: true, doneAt: 1 }] } }), async ({ flips, section, tap }) => {
    await section('Spellbook')
    await tap('Cantrips')
    await flips('switching one off', 'Floss on Focus')
    await flips('and on again', 'Floss on Focus')
  }],
  ['a total reached', save({ level: 11, xp: 3400, abilities: { goals: 'on' }, today: { items: [item('b', 'Read the long book'), item('s1', NAMES[1])] }, spells: [spell('b', 'Read the long book', { goal: { total: 10, start: 0, unit: 'pages', session: 10, finishedOn: null } })] }), async ({ page, still, tap, watch }) => {
    await tap(/^Read the long book/)
    await still('looking at the amount', 'Close')
    await tap(/^Read the long book/)
    await watch('typing another amount', () => page.getByLabel('How many pages this time?').tap().then(() => page.keyboard.type('5')), 300)
    await tap('Cast')
    await still('answering the question after it', 'Not yet')
  }],
  ['concentrating', save(), async ({ still, tap }) => {
    await tap('Change Call the dentist')
    await tap('Concentrate on this')
    await still('starting a timer', 'Start a timer', { wait: 1500 })
    await still('pausing it', 'Pause timer')
    await tap('Back to Today')
    await still('casting it from the list', /^Call the dentist/, { hold: true })
  }],
  ['the prepare sheet', save({ today: { items: [] } }), async ({ page, still, tap }) => {
    await tap(/^Prepare a spell/)
    const row = (n) => new RegExp(`^${n}`)
    for (const n of NAMES.slice(0, 5)) if (await page.getByRole('dialog').getByRole('button', { name: row(n) }).isEnabled()) await still(`ticking ${n}`, row(n))
    await still('unticking one', row(NAMES[0]))
  }],
  ['settings', save(), async ({ page, section, tap, flips, still }) => {
    await section('Character')
    await tap('Settings')
    for (const s of ['Reduce motion', 'Vibration', 'Sounds', 'Hold to cast']) if (await page.getByRole('switch', { name: s }).count()) await flips(s, s)
    await flips('Vibration again', 'Vibration')
    if (await page.getByRole('button', { name: 'Test vibration' }).count()) await still('testing vibration', 'Test vibration')
    // This browser can't be asked for permission, so it says so.
    await flips('a reminder that isn’t allowed', /^Morning/)
    await tap('Report a problem')
    await still('copying a report', 'Copy')
  }],
  ['setup', null, async ({ still, tap, page }) => {
    await still('choosing from the sample list', 'Call the dentist')
    await still('choosing another', 'Do one load of laundry')
    await tap('Get started')
    await still('a practice tap', /^Take one slow breath/, { wait: WATCH })
    await still('a second', /^Take one slow breath/, { wait: WATCH })
    await still('a practice cast', /^Take one slow breath/, { hold: true })
    await still('a practice ward', /^No social media/, { hold: true })
    await still('a practice cantrip', /^Drink a glass of water/)
    await tap('Next')
    await still('picking a spell', 'Walk 10 minutes')
    await tap('Call someone in your family')
    await tap('Next')
    await still('choosing a spell for today', 'Walk 10 minutes')
    await still('swapping it for a longer name', 'Call someone in your family')
    await still('taking it back', 'Call someone in your family')
    await tap('Walk 10 minutes')
    await tap('Next')
    await tap(/^Self-care/)
    await still('picking a cantrip', 'Floss')
    await tap(/^Home/)
    await tap('Make the bed')
    await tap(/^Mind/)
    await tap('Read one page')
    await tap('Next')
    await still('choosing a cantrip to start with', 'Floss')
    await still('and the last one there is room for', 'Make the bed')
    await tap('Next')
    await tap('Next')
    await still('a tap on the practice day’s spell', /^Walk 10 minutes/, { wait: WATCH })
    await still('casting it', /^Walk 10 minutes/, { hold: true })
    await still('casting its cantrip', 'Floss')
  }],
  ['the website', null, async ({ still, page }) => {
    await page.goto(SITE, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready.then(() => true))
    await still('choosing a spell', 'Do one load of laundry')
    await still('a tap that should be held', 'Cast Do one load of laundry')
    await still('changing the plan', 'Choose another')
    await still('choosing another spell', 'Read 10 pages')
    await still('holding to finish the day', 'Cast Read 10 pages', { hold: true })
    await still('starting again', 'Try another day')
    await still('choosing the third spell', 'Cook dinner at home')
    await still('finishing with a tap', 'Cast spell')
    await still('starting again after a tap', 'Try another day')
  }],
]

let failed = true
try {
  await waitForServer()
  browser = await chromium.launch(CHROMIUM ? { executablePath: CHROMIUM } : {})
  for (const width of [390, 360]) await Promise.all(RUNS.map(([name, state, run]) => open(name, state, run, width)))
  const bad = results.filter(([, ok]) => !ok)
  for (const [name, ok, detail] of results) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  (${detail})`}`)
  console.log(`\n${results.length - bad.length}/${results.length} passed`)
  failed = bad.length > 0
} finally {
  await browser?.close()
  server.kill()
}
process.exit(failed ? 1 : 0)
