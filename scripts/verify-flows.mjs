// Goes through the built app the way a few different people would, on a phone-size
// screen, tapping only what they can see. Each run starts with empty storage of its own.
// It finds things that break or get lost, not whether anyone enjoys the app.
// It runs weekly and before a release, not on every change: see docs/CHECKS.md.
// Run: npm run build:preview && npm run verify:flows
// Add names to run only those people: npm run verify:flows -- newcomer daily
// SHOTS=some/folder also saves a picture of each step, to look through by eye.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const PORT = 4183
const BASE = process.env.BASE_PATH ?? '/'
const ORIGIN = `http://localhost:${PORT}${BASE}app/`
const CHROMIUM = [process.env.CHROMIUM_PATH].find((p) => p && existsSync(p))
const SHOTS = process.env.SHOTS
const ONLY = process.argv.slice(2)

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

let browser

/** One person's run. A step that can't be done fails that run and leaves the others going. */
async function person(name, run, reducedMotion = 'reduce') {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, hasTouch: true, isMobile: true, reducedMotion,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  let shots = 0
  const button = (label, exact = typeof label === 'string') => page.getByRole('button', { name: label, exact })
  const me = {
    page,
    button,
    check: (what, ok, detail = '') => results.push([`${name}: ${what}`, Boolean(ok), detail]),
    tap: (label) => button(label).tap(),
    /** Ends setup and turns down the intro quest, whose XP and place on Focus would be in every other check. The explorer accepts it. */
    begin: async () => {
      await button('Go to Focus').tap()
      await button('No thanks').tap()
    },
    /** Puts a finger on something and leaves it there for this long. */
    hold: async (label, ms = 600) => {
      const spot = button(label)
      await spot.scrollIntoViewIfNeeded()
      const { x, y, width, height } = await spot.boundingBox()
      const touch = await context.newCDPSession(page)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] })
      await page.waitForTimeout(ms)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await touch.detach()
    },
    choose: (label) => page.getByRole('dialog').getByRole('button', { name: label }).tap(),
    section: (label) => page.getByRole('navigation').getByRole('button', { name: label }).tap(),
    top: (label) => page.locator('.segments').first().getByRole('button', { name: label }).tap(),
    line: () => page.locator('.day-line').textContent(),
    // Some texts are also on the page unseen, to keep their room.
    sees: async (text) => (await page.getByText(text).filter({ visible: true }).count()) > 0,
    toBottom: () => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)),
    scrolled: () => page.evaluate(() => window.scrollY),
    shot: async (step) => {
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-${String(++shots).padStart(2, '0')}-${step}.png`) })
    },
    debug: async (label, times = 1) => {
      await me.section('Character')
      await me.top('Settings')
      for (let i = 0; i < times; i++) {
        await me.tap(label)
      }
      await me.section('Focus')
    },
    levelUp: async (times = 1) => {
      await me.debug('Fill the XP bar', times)
      for (let i = 0; i < times; i++) {
        await me.tap('Level up')
        await me.tap('Continue')
      }
    },
  }
  try {
    await page.goto(ORIGIN, { waitUntil: 'load' })
    await run(me)
  } catch (e) {
    me.check('gets to the end', false, e.message.split('\n')[0])
    await me.shot('stuck')
  }
  me.check('no page errors', errors.length === 0, errors.join('; '))
  await context.close()
}

/** Reads each screen and follows it, then plans the next day. */
async function newcomer(me) {
  const { page, check, tap, hold, choose, section, top, line, sees, shot } = me
  await shot('opening')
  await tap('Get started')
  const pressed = (name) => page.getByRole('button', { name }).getAttribute('aria-pressed')
  await tap(/^Take one slow breath/)
  check('setup says to hold when the practice spell is only tapped', (await sees('Hold to cast')) && (await pressed(/^Take one slow breath/)) === 'false')
  await hold(/^Take one slow breath/)
  await hold(/^No social media/)
  check('holding casts the practice spell and ward', (await pressed(/^Take one slow breath/)) === 'true' && (await pressed(/^No social media/)) === 'true')
  for (let i = 0; i < 3; i++) await tap(/^Drink a glass of water/)
  check('a practice cantrip counts each tap', await sees('3 today'))
  await tap('Undo one: Drink a glass of water')
  check('and can be taken back', await sees('2 today'))
  await shot('practice')
  await tap('Next')
  for (const name of ['Walk 10 minutes', 'Do one load of laundry', 'Call someone in your family']) await tap(name)
  await tap('Next')
  await tap(/^Prepare a spell/)
  await choose(/^Do one load of laundry/)
  await tap('Done')
  await shot('first-spell')
  await tap('Next')
  await tap(/^Self-care/)
  await tap('Floss')
  await tap(/^Home/)
  await tap('Make the bed')
  await tap(/^Mind/)
  await tap('Read one page')
  await shot('cantrip-groups')
  await tap(/^Mind/)
  check('a closed category says how many are picked', (await sees('4 cantrips · 1 picked')) && !(await page.getByText('Read one page').count()))
  await tap('Next')
  await tap('Floss')
  await tap('Make the bed')
  await tap('Next')
  await tap('Next')
  await me.begin()
  await shot('today')
  check('setup ends with one spell and two cantrips', (await line()) === '1 spell for today' && (await sees('0 of 2 done')))
  const gain = page.locator('.xp-gain')
  const read = page.getByRole('status')
  // It is drawn just after the tap that gave it.
  const gives = (text) => gain.filter({ hasText: text }).waitFor({ timeout: 1000 }).then(() => true, () => false)
  check('Today says how to cast', await sees('Press and hold to cast'))
  await hold(/^Do one load of laundry/)
  check('the hint goes after the first cast', !(await sees('Press and hold to cast')))
  check('holding the spell casts it', (await line()) === 'Done. Take a long rest.')
  check('casting shows the XP it gave', await gives('+15 XP'))
  await shot('cast')
  await tap(/^Do one load of laundry/)
  check('undoing it only takes the XP off', await gain.waitFor({ state: 'detached', timeout: 700 }).then(() => true, () => false))
  await page.waitForTimeout(1200)
  check('and nothing is read out', (await read.textContent()) === '')
  await hold(/^Do one load of laundry/)
  await tap('Floss')
  check('a cantrip shows its own', await gives('+2 XP'))
  await page.waitForFunction(() => document.querySelector('[role=status]').textContent !== '')
  // The laundry may have come with a kind word, which is read out after the amount.
  check('two in a row are read out as one amount', /^\+17 XP(\. |$)/.test(await read.textContent()))
  await gain.waitFor({ state: 'detached' })
  await tap('XP log')
  check('the XP log says what gives XP', await page.getByRole('heading', { name: 'How you earn XP' }).isVisible())
  check('and only names what they have', !(await page.getByRole('dialog').innerText()).includes('Finishing'))
  await shot('xp-log')
  await page.keyboard.press('Escape')
  await top('Tomorrow')
  await tap('Same as today')
  check('XP given behind a pop-up waits for it to close', (await gain.count()) === 0)
  await tap('Done')
  check('then shows', await gives('+2 XP'))
  await shot('prepared')
  check('tomorrow can be the same as today', (await line()) === '1 spell ready')
  await shot('tomorrow')
  await section('Spellbook')
  check('what was not picked is still in the Spellbook', await sees('Call someone in your family'))
  await shot('spellbook')
  check('with today cast and tomorrow full, a swap is for tomorrow', await sees('Both days are full'))
  await section('Focus')
  await top('Tomorrow')
  await tap(/^Do one load of laundry/)
  await tap('Put back in Spellbook')
  await section('Spellbook')
  await shot('today-used')
  await tap('Prepare Walk 10 minutes for tomorrow')
  await section('Focus')
  check('with today cast, Prepare is for tomorrow', await page.getByRole('button', { name: 'Tomorrow (1)' }).isVisible())
}

/** Skips setup, types something and taps the big button instead of the small one. */
async function hurried(me) {
  const { page, button, check, tap, choose, top, section, line, sees, toBottom, scrolled, shot } = me
  await tap('Get started')
  await tap('Skip for now')
  await toBottom()
  await tap('Skip for now')
  check('the next setup step starts at its top', (await scrolled()) === 0)
  await shot('cantrips')
  await tap('Skip for now')
  await tap('Next')
  await me.begin()
  await tap(/^Prepare a spell/)
  await tap('New spell')
  await page.getByLabel('Name your new spell').fill('Clean the garage')
  await shot('typed')
  await tap('Done')
  check('a typed spell is kept by Done', (await line()) === '1 spell for today' && (await sees('Clean the garage')))
  await shot('after-done')

  // The box also searches, so what matches a choice is not taken for a new spell.
  await tap('Change Clean the garage')
  await tap('Put back in Spellbook')
  await tap(/^Prepare a spell/)
  await tap('New spell')
  await page.getByLabel('Name your new spell').fill('garage')
  await tap('Done')
  check('a search that found something adds nothing', (await line()) === 'Your spellbook is open')
  await section('Spellbook')
  check('and no second spell is made', (await page.locator('.book-row').count()) === 1)

  await tap('New spell, ward or cantrip')
  await choose(/^Ward/)
  await page.getByLabel('Name', { exact: true }).fill('No phone at dinner')
  await tap('Save')
  check('a new ward is saved from the Spellbook', await button('Prepare No phone at dinner for today').isVisible())
  await tap('Wards')
  check('Wards shows only those', (await page.locator('.book-row').count()) === 1)
  await tap('Cantrips')
  await page.reload()
  check('a refresh keeps showing cantrips', (await button('Cantrips').getAttribute('aria-pressed')) === 'true' && (await sees('Add a cantrip')))
  await top('Spells')
  check('Spells shows everything again', await sees('Known'))

  await button('Skill tree').tap()
  await toBottom()
  await section('Focus')
  check('a section opens at its top', (await scrolled()) === 0)
}

/** Adds something of their own during setup. */
async function ownThing(me) {
  const { page, check, tap, choose, line, sees } = me
  await tap('Get started')
  await tap('Skip for now')
  await tap('Add your own')
  await page.getByLabel('Name something you’d like to do').fill('Clean the garage')
  await tap('Next')
  await tap(/^Prepare a spell/)
  await choose(/^Clean the garage/)
  await tap('Done')
  await tap('Next')
  await tap('Skip for now')
  await tap('Next')
  await me.begin()
  check('what they typed can be their first spell', (await line()) === '1 spell for today' && (await sees('Clean the garage')))
}

/** Plans something, moves it, and comes back a week later. */
async function returning(me) {
  const { page, check, tap, choose, section, line, sees, debug, shot } = me
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Read 10 pages')
  await tap('Next')
  await tap(/^Prepare a spell/)
  await choose(/^Walk 10 minutes/)
  await tap('Done')
  await tap('Next')
  await tap(/^Self-care/)
  await tap('Floss')
  await tap('Next')
  await tap('Next')
  await me.begin()
  await debug('Next day', 7)
  await shot('back')
  check('a new day is open', (await line()) === 'Your spellbook is open')
  check('nothing on it mentions the days away', !/missed|streak|days? ago|yesterday/i.test(await page.locator('main').innerText()))
  await tap('Same as last time')
  await tap('Done')
  check('one tap brings the old plan back', await sees('Walk 10 minutes'))

  await tap('Change Walk 10 minutes')
  const later = await page.getByLabel('Move to another day').getAttribute('min')
  const day = new Date(`${later}T12:00:00`)
  day.setDate(day.getDate() + 3)
  const p = (n) => String(n).padStart(2, '0')
  await page.getByLabel('Move to another day').fill(`${day.getFullYear()}-${p(day.getMonth() + 1)}-${p(day.getDate())}`)
  await tap('Move')
  check('a moved spell leaves today', (await line()) === 'Your spellbook is open')
  await section('Spellbook')
  check('the Spellbook says which day it moved to', await sees(/Prepared for \w{3}, /))
  await shot('moved')
  await section('Focus')
  await debug('Next day', 4)
  check('and is there on its day', (await line()) === '1 spell for today' && (await sees('Walk 10 minutes')))
}

/** Someone who has used it for a while: more slots, a book to open, a harder spell. */
async function regular(me) {
  const { page, button, check, tap, section, sees, debug, levelUp, shot } = me
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Next')
  await tap('Skip for now')
  await tap('Skip for now')
  await tap('Next')
  await me.begin()
  const top = async () => (await page.locator('.subtabs').boundingBox()).y
  const before = await top()
  await debug('Fill the XP bar')
  check('a level waits without opening anything', (await page.getByRole('dialog').count()) === 0 && (await sees('You reached level 2')))
  check('and moves nothing on the page', (await top()) === before)
  await shot('level-ready')
  await page.reload()
  await tap('Level up')
  await shot('level-up')
  check('it says what the level gives', await sees(/2 slots a day/))
  await tap('Continue')
  check('the button goes once it is used', (await button('Level up').count()) === 0)
  await levelUp(3)
  check('a higher level has more slots', await sees(/^[3-5] slots free$/))
  await debug('Earn a harder spell')
  await shot('move-up')
  await tap('See it')
  await shot('move-up-open')
  await tap('Yes, tomorrow')
  check('the harder spell is waiting for tomorrow', await button('Tomorrow (1)').isVisible())
  await section('Spellbook')
  await tap('Skill tree')
  check('a locked spell says what it takes', await sees(/^10 days of tier 2$/))
  await tap(/^Endurance/)
  await tap(/^Open for/)
  check('a skill point opens a book', await button(/^Take a fitness class.*open to add/).isVisible())
  await shot('tree')
  await section('Character')
  check('the Character screen shows the level', await page.locator('.hero').isVisible())
  await shot('character')
}

/** Refreshes on every page, scrolled down, then opens the app fresh. */
async function refresher(me) {
  const { page, check, tap, section, top, toBottom, scrolled } = me
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  for (const label of ['Next', 'Skip for now', 'Skip for now', 'Next', 'Go to Focus']) await tap(label)
  // Short enough that every page scrolls.
  await page.setViewportSize({ width: 390, height: 320 })
  const at = async () => [
    await page.getByRole('navigation').locator('[aria-current=page]').textContent(),
    await page.locator('.subtabs [aria-pressed=true]').textContent(),
  ].join(' > ')
  for (const [name, pages] of [
    ['Focus', ['Today', 'Tomorrow']],
    ['Spellbook', ['Spells', 'Quests', 'Skill tree']],
    ['Character', ['Profile', 'Progress', 'Settings']],
  ]) {
    await section(name)
    for (const label of pages) {
      await top(label)
      await toBottom()
      const down = await scrolled()
      await page.reload()
      await page.locator('.subtabs').waitFor()
      // The browser puts an old scroll position back a moment after the page loads.
      await page.waitForTimeout(300)
      check(`a refresh stays on ${name} > ${label}, at the top`, down > 0 && (await at()) === `${name} > ${label}` && (await scrolled()) === 0, `${await at()}, from ${down} to ${await scrolled()}`)
    }
  }
  const pull = () => page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY)
  check('pulling down can refresh', (await pull()) === 'auto')
  await section('Focus')
  await tap(/^Prepare a spell/)
  check('but not from a pop-up', (await pull()) === 'none')
  await tap('Done')
  await section('Character')
  await page.goto(ORIGIN)
  check('opening the app starts on Focus', (await at()) === 'Focus > Today')
}

/** Holds off from something all day, and says so the next morning. */
async function holdingOff(me) {
  const { page, check, tap, hold, line, sees, debug, section, top, shot } = me
  const xp = () => page.locator('.xp-text').textContent()
  await tap('Get started')
  await tap('Skip for now')
  await tap('Skip for now')
  await tap('Skip for now')
  await tap('Next')
  await me.begin()
  await tap(/^Prepare a spell/)
  await tap('New spell')
  await tap('Ward')
  await shot('new-ward')
  await tap('No alcohol')
  await tap('Done')
  check('a ward fills a slot', (await line()) === '1 ward for today' && (await sees('Press and hold tonight to mark it')))
  await shot('today')
  const before = await xp()
  await debug('Next day')
  await shot('next-morning')
  await hold(/^No alcohol Held yesterday\?/)
  check('it can be marked held the next morning', (await sees('Held yesterday')) && (await xp()) !== before)
  await tap(/^No alcohol Held yesterday$/)
  check('and taken back', (await sees('Press and hold to mark it')) && (await xp()) === before)
  await tap('Dismiss No alcohol')
  check('putting it away leaves nothing about it on Today', !(await page.locator('main').innerText()).includes('No alcohol'))
  await tap('Same as yesterday')
  await tap('Done')
  await hold(/^No alcohol Ward/)
  check('a ward can be brought back and held the same day', (await line()) === 'Done. Take a long rest.')
  await section('Character')
  await top('Progress')
  check('it has its own group on the Progress grid', await page.getByRole('rowheader', { name: 'Wards' }).isVisible())
  await shot('progress')
  await section('Spellbook')
  await tap('Skill tree')
  await tap('Wards')
  check('the days held count towards a harder ward', await me.button(/^No alcohol on a night out.*1 of 5 days/).isVisible())
  await tap(/^No social media.*tier 1, open/)
  await tap('Add to Spellbook')
  check('a ward is added from the tree', await me.button(/^No social media.*tier 1, in your Spellbook/).isVisible())
  await shot('ward-tree')
}

/** Keeps pulling up when the page has run out, to see what is under it. */
async function curious(me) {
  const { page, check, tap, shot } = me
  await tap('Get started')
  await tap('Skip for now')
  await tap('Skip for now')
  await tap('Skip for now')
  await tap('Next')
  await me.begin()
  const touch = await page.context().newCDPSession(page)
  const finger = (type, x, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const drag = async (dx, dy, from = 500) => {
    await finger('touchStart', 200, from)
    for (let i = 1; i <= 20; i++) await finger('touchMove', 200 + (dx * i) / 20, from + (dy * i) / 20)
    await page.waitForTimeout(250)
  }
  const letGo = async () => {
    await finger('touchEnd')
    await page.waitForTimeout(600)
  }
  const lifted = () => page.evaluate(() => -parseFloat(document.querySelector('main').style.translate.split(' ')[1] ?? '0'))
  const awake = () => page.locator('.beneath.awake').count()
  const drawing = () => page.locator('.beneath svg').innerHTML()

  check('a short page has nowhere to scroll', await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight))
  const seen = new Set()
  for (let i = 1; i <= 3; i++) {
    seen.add(await drawing())
    await drag(0, -110)
    check(`pull ${i} lifts the page without waking it`, (await lifted()) > 20 && !(await awake()))
    await shot(`peek-${i}`)
    await letGo()
    check(`letting go of pull ${i} puts the page back`, (await lifted()) === 0)
  }
  check('three pulls show three creatures', seen.size === 3)
  await drag(0, -20)
  check('a small slip does nothing', (await lifted()) === 0)
  await letGo()
  await drag(150, -60)
  check('nor does a sideways swipe', (await lifted()) === 0)
  await letGo()
  await drag(0, 200, 300)
  check('pulling down is left to the browser', (await lifted()) === 0 && !(await page.locator('html.pulling-up').count()))
  await letGo()

  await me.section('Character')
  await me.top('Settings')
  await page.setViewportSize({ width: 390, height: 560 })
  check('a long page has somewhere to scroll', await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 100))
  await drag(0, -60)
  check('ordinary scrolling only scrolls', (await me.scrolled()) > 0 && (await lifted()) === 0)
  await letGo()
  // A set distance from the end, so the page can grow without this drag falling short.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight - innerHeight - 200))
  await drag(0, -450)
  check('one long drag scrolls to the end and carries on past it', (await lifted()) > 20)
  await drag(0, 200, 200)
  check('scrolling back up puts the page back', (await lifted()) === 0)
  await letGo()
  for (let i = 1; i <= 3; i++) {
    await me.toBottom()
    await drag(0, -300)
    check(`a long pull ${i} at the end wakes it`, (await awake()) === 1)
    await shot(`awake-${i}`)
    await letGo()
  }
  check('nothing is left moved or switched off', (await lifted()) === 0 && !(await page.locator('html.pulling-up').count()))
  await page.getByRole('switch', { name: 'Reduce motion' }).tap()
  await me.toBottom()
  await drag(0, -300)
  check('it stays away with Reduce motion on', (await lifted()) === 0)
  await letGo()

  await page.getByRole('switch', { name: 'Reduce motion' }).tap()
  await tap('XP log')
  await drag(0, -300)
  check('and behind a pop-up', (await lifted()) === 0)
  await letGo()
}

/** Has the app open twice, changes their mind, and comes back to a goal late. Nothing they had may go missing. */
async function keeper(me) {
  const { page, check, tap, choose, section, sees, shot } = me
  const KEY = 'spell-slots/v2'
  const stored = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY)
  const reopen = async (raw) => {
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, raw])
    await page.reload({ waitUntil: 'load' })
  }
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Next')
  await tap('Skip for now')
  await tap('Skip for now')
  await tap('Next')
  await me.begin()
  await section('Spellbook')
  await tap(/^Walk 10 minutes/)
  const { id } = (await stored()).spells[0]
  await tap('Archive')
  await section('Focus')
  await tap(/^Prepare a spell/)
  await choose(/^Vitality/)
  await choose(/^Walk 10 minutes/)
  await choose(/^Walk 10 minutes/)
  await tap('Done')
  const [walk] = (await stored()).spells
  check('unticking a spell that was archived archives it again', walk?.id === id && walk.archived)

  // The first day has no side quest, so they started earlier.
  await reopen(JSON.stringify({ ...await stored(), enrolledOn: '2026-01-01' }))
  const other = await page.context().newPage()
  await other.goto(ORIGIN, { waitUntil: 'load' })
  await other.getByRole('button', { name: /^Accept quest: / }).tap()
  await other.close()
  await page.getByRole('button', { name: /^Drop side quest/ }).waitFor()
  check('what was done in another tab shows up here', (await stored()).sideQuest !== null)

  await tap(/^Prepare a spell/)
  await tap('New spell')
  await page.getByLabel('Name your new spell').fill('Water the plants')
  await tap('Done')
  await me.top(/^Tomorrow/)
  await tap(/^Prepare a spell/)
  await tap('New spell')
  await page.getByLabel('Name your new spell').fill('Return the books')
  await tap('Done')
  await me.top(/^Today/)
  await tap('Change Water the plants')
  await tap('Move to tomorrow')
  await shot('full-tomorrow')
  await choose('Return the books')
  await me.top(/^Tomorrow/)
  check('moving a spell to a full day swaps it in', (await sees('Water the plants')) && !(await page.locator('main').innerText()).includes('Return the books'))

  // Level 11, with a goal worked on for five days that reached its total yesterday and was left at that.
  const save = await stored()
  const goal = { total: 50, start: 0, unit: 'pages', session: 10, finishedOn: null }
  const worked = Object.fromEntries([1, 2, 3, 4, 5].map((ago) => {
    const then = new Date()
    then.setDate(then.getDate() - ago)
    const date = [then.getFullYear(), then.getMonth() + 1, then.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
    const item = { id: `i${ago}`, spellId: id, name: 'Read it', cue: '', target: '10 pages', tier: null, amount: 10, done: true, doneAt: null }
    return [date, { date, items: [item], cantrips: [], extras: [] }]
  }))
  await reopen(JSON.stringify({
    ...save, level: 11, seenLevel: 11, xp: 3400, abilities: { goals: 'on' },
    spells: [{ ...save.spells[0], name: 'Read it', catalogId: null, archived: false, goal }],
    days: { ...save.days, ...worked },
  }))
  await section('Spellbook')
  await tap(/^Read it/)
  await shot('goal')
  check('a goal is not finished from the Spellbook', (await page.getByRole('button', { name: 'Mark finished' }).count()) === 0 && (await sees('To finish it, prepare it for today')))
  await tap('Prepare for today')
  await page.keyboard.press('Escape')
  await section('Focus')
  await tap('Change Read it')
  await tap('Mark finished')
  check('a goal can be finished on a later day, for its XP', (await stored()).xp === 3420 && !(await sees('Read it')))

  await reopen('{"version":2,')
  await page.getByRole('button', { name: 'Get started' }).waitFor()
  check('a damaged save is kept, not written over', (await page.evaluate(() => localStorage.getItem('spell-slots/unreadable'))) === '{"version":2,')
}

/** Shares three days of going to bed on time, first without a share menu and then with one. */
async function sharer(me) {
  const { page, button, check, tap, section, sees, shot } = me
  const stored = () => page.evaluate(() => localStorage.getItem('spell-slots/v2'))
  await tap('Get started')
  await tap('Skip for now')
  await tap('Go to bed on time')
  await tap('Next')
  await tap('Skip for now')
  await tap(/^Home/)
  await tap('Make the bed')
  await tap('Next')
  await tap('Next')
  await me.begin()
  await section('Spellbook')
  await tap('Go to bed on time')
  check('nothing to share before anything is done', (await button(/^Share/).count()) === 0)
  const save = JSON.parse(await stored())
  const spellId = save.spells[0].id
  // Far apart, because only the number of days counts.
  for (const date of ['2025-01-02', '2025-03-04', '2025-06-07'])
    save.days[date] = { date, cantrips: [], extras: [], items: [{ id: date, spellId, name: 'Go to bed on time', cue: '', target: null, tier: null, done: true, doneAt: null }] }
  await page.evaluate((s) => localStorage.setItem('spell-slots/v2', s), JSON.stringify(save))

  const openCard = async () => {
    await section('Spellbook')
    await tap('Go to bed on time')
    await tap('Share your 3 days')
  }
  await page.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true, writable: true }) })
  await page.reload({ waitUntil: 'load' })
  await openCard()
  await shot('picture')
  const before = await stored()
  const [picture] = await Promise.all([page.waitForEvent('download'), tap('Save picture')])
  check('without a share menu the picture can be saved', picture.suggestedFilename() === 'spell-slots-3-days.png' && (await button('Share').count()) === 0)

  await page.evaluate(() => {
    navigator.canShare = () => true
    Object.defineProperty(navigator, 'share', { configurable: true, value: async ({ files, text }) => {
      window.shared = { text, type: files[0].type, count: files.length }
      if (window.refuse) throw new DOMException('', window.refuse)
    } })
  })
  await page.getByLabel('Name on the picture').fill('')
  await tap('Share')
  const shared = await page.evaluate(() => window.shared)
  check('a cleared name isn’t shared', shared.count === 1 && shared.type === 'image/png' && shared.text === '3 days and counting', shared.text)
  await page.evaluate(() => { window.refuse = 'AbortError' })
  await tap('Share')
  check('closing the share menu says nothing', !(await page.getByText('didn’t open').count()))
  await page.evaluate(() => { window.refuse = 'NotAllowedError' })
  await tap('Share')
  await page.getByText('didn’t open').waitFor()
  check('a share menu that fails says what to do', await sees('Save the picture instead.'))
  check('sharing changes nothing in the save', (await stored()) === before)
}

/** Comes back at level 10 from when levels took longer, then drinks a lot of water. */
async function sipper(me) {
  const { page, button, check, tap, hold, choose, section, top, sees, shot } = me
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('spell-slots/v2')))
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Next')
  await tap('Skip for now')
  await tap(/^Health/)
  await tap('Drink a glass of water')
  await tap(/^Home/)
  await tap('Make the bed')
  await tap('Next')
  await tap('Next')
  await me.begin()
  const save = await stored()
  const levelLog = Array.from({ length: 10 }, (_, i) => ({ level: i + 1, date: save.today }))
  await page.evaluate((s) => localStorage.setItem('spell-slots/v2', s), JSON.stringify({ ...save, spells: [{ ...save.spells[0], name: 'Walk 40 minutes', catalogId: 'walk-40' }], level: 10, seenLevel: 10, xp: 4300, levelLog }))
  await page.reload({ waitUntil: 'load' })
  check('new levels wait to be claimed', (await stored()).level === 10)
  for (let i = 0; i < 2; i++) {
    await tap('Level up')
    await tap('Continue')
  }
  const moved = await stored()
  check('a level 10 save moves up and keeps its XP', moved.level === 12 && moved.xp === 4300)

  const water = button(/^Drink a glass of water/)
  const undo = button('Undo one: Drink a glass of water')
  const before = await water.boundingBox()
  for (let i = 0; i < 8; i++) await water.tap()
  // Forced, because it says it can't be tapped any more.
  await water.tap({ force: true })
  check('a cantrip counts each tap, up to its limit', await sees('8 today'))
  check('and pays for the first three', (await stored()).xp === 4306)
  const after = await water.boundingBox()
  check('counting moves nothing', before.y === after.y && before.width === after.width && before.height === after.height)
  await tap('Make the bed')
  await shot('counted')
  for (let i = 0; i < 6; i++) await undo.tap()
  check('undo takes back one at a time, with its XP', (await sees('2 today')) && (await stored()).xp === 4306)
  await tap('Make the bed')
  check('one that does not repeat is undone by a second tap', (await stored()).xp === 4304)
  await tap('XP log')
  check('the XP log has it on one line', await sees('Drink a glass of water · 2 times'))
  await shot('log')
  await page.keyboard.press('Escape')

  await section('Spellbook')
  await tap('Cantrips')
  await tap(/^Make the bed/)
  await tap('More')
  await shot('switch')
  await page.keyboard.press('Escape')
  await section('Focus')
  await button(/^Make the bed/).tap()
  await button(/^Make the bed/).tap()
  check("any cantrip's limit can be changed", (await page.getByText('2 today').count()) === 2)

  await section('Spellbook')
  await tap('Cantrips')
  await page.locator('summary', { hasText: 'Mind' }).click()
  check('cantrips are added by category', await button('Add Read one page').isVisible())
  await shot('cantrip-list')
  await tap('New spell, ward or cantrip')
  await choose(/^Cantrip/)
  check('writing a cantrip leaves the keyboard closed', await page.evaluate(() => document.activeElement.tagName !== 'INPUT'))
  await page.getByLabel('Name').fill('make the bed')
  check('it says when there is one already', await sees('You already have a cantrip with that name.'))
  await page.getByLabel('Name').fill('Practice one song')
  await tap('More')
  await shot('cantrip-written')
  await tap('Save')
  check('a written cantrip is turned on', await page.getByRole('switch', { name: 'Practice one song on Focus' }).isChecked())
  await section('Focus')
  await tap(/^Practice one song/)
  await tap(/^Practice one song/)
  check('and is on Today with its own limit', (await page.getByText('2 today').count()) === 3)
  await section('Spellbook')
  await tap('Cantrips')
  await tap(/^Practice one song/)
  await tap('Delete cantrip')
  check('and can be deleted', !(await sees('Practice one song')))
  await section('Focus')

  await tap(/^Prepare a spell/)
  await choose(/^Walk 40 minutes/)
  await tap('Done')
  await hold(/^Walk 40 minutes/)
  check('a tier 3 spell shows what it gave, with the bonus for finishing the day', await page.locator('.xp-gain').filter({ hasText: '+20 XP' }).waitFor({ timeout: 1000 }).then(() => true, () => false))
  await shot('tier-3')
  await tap('XP log')
  check('the XP log lists what each tier gives', (await sees('At tier 2')) && (await sees('At tier 3 or higher')))
  check('and has the bonus for doing everything', await sees('Did everything you prepared'))
  await shot('tier-log')
}

/** Sets a daily walk to repeat from its menu, then skips it on one busy day. */
async function daily(me) {
  const { page, check, tap, choose, top, line, sees, shot, button } = me
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Next')
  await tap(/^Prepare a spell/)
  await choose(/^Walk 10 minutes/)
  await tap('Done')
  await tap('Next')
  await tap('Skip for now')
  await tap('Next')
  await me.begin()
  await me.levelUp()
  check('nothing mentions repeating until the menu is opened', !(await page.getByText(/repeat/i).count()))
  await tap('Change Walk 10 minutes')
  await shot('menu')
  await tap('Repeat')
  await tap('Every day')
  check('the menu says it repeats', await button('Repeats: every day').isVisible())
  await shot('repeat')
  await page.keyboard.press('Escape')
  await top('Tomorrow')
  check('tomorrow has it, without the XP for preparing', (await line()) === '1 spell ready' && !(await sees('+2 XP')))
  await shot('tomorrow')
  await me.debug('Next day')
  await top('Today')
  check('the next day has it too', (await line()) === '1 spell for today' && (await sees(/Repeats$/)))
  await tap('Change Walk 10 minutes')
  await tap('Skip today')
  check('one tap skips a day', (await line()) === 'Your spellbook is open')
  await me.debug('Next day')
  await top('Today')
  check('and it is back the day after', (await line()) === '1 spell for today')
}

/** Feels for a buzz on a phone that has them, then opens the app on ones that don't. */
async function buzzed(me) {
  const { page, check, tap, hold, choose, section, top, sees, shot } = me
  // Notes what the phone is asked to do, since nothing here can feel it.
  await page.addInitScript(() => {
    window.buzzes = []
    window.shortest = Infinity
    navigator.vibrate = (pattern) => {
      window.shortest = Math.min(window.shortest, ...pattern.filter((_, i) => i % 2 === 0))
      return window.buzzes.push(pattern.length) > 0
    }
  })
  await page.reload({ waitUntil: 'load' })
  const felt = async () => (await page.evaluate(() => window.buzzes.splice(0))).join(' ')
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Next')
  await tap('Skip for now')
  await tap(/^Home/)
  await tap('Make the bed')
  await tap('Next')
  await tap('Next')
  await me.begin()
  if (!(await page.getByRole('button', { name: /^Walk 10 minutes/ }).count())) {
    await tap(/^Prepare a spell/)
    await choose(/^Walk 10 minutes/)
    await tap('Done')
  }
  check('getting ready is silent', (await felt()) === '')
  await tap(/^Make the bed/)
  check('casting is one short tap', (await felt()) === '1')
  await tap(/^Make the bed/)
  check('undoing is silent', (await felt()) === '')
  await hold(/^Walk 10 minutes/)
  check('the last spell of the day is two', (await felt()) === '3')
  await tap(/^Walk 10 minutes/)
  await page.evaluate(() => Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { hasBeenActive: false } }))
  await hold(/^Walk 10 minutes/)
  check('a hold as the first touch still gives it, once', (await felt()) === '3')
  await page.evaluate(() => { delete navigator.userActivation })
  await me.debug('Fill the XP bar')
  check('a level that waits is silent', (await felt()) === '')
  await tap('Level up')
  check('claiming it is the big one', (await felt()) === '5')
  await tap('Continue')

  await section('Character')
  await top('Settings')
  const vibration = page.getByRole('switch', { name: 'Vibration' })
  await vibration.scrollIntoViewIfNeeded()
  await shot('switch')
  await vibration.tap()
  await section('Focus')
  await tap(/^Make the bed/)
  // The XP shows a moment after the tap, so by then a buzz would have come too.
  await page.locator('.xp-gain', { hasText: '+2 XP' }).waitFor()
  check('turned off, it is silent', (await felt()) === '')
  await section('Character')
  await top('Settings')
  await vibration.tap()
  check('turning it on gives one to feel', (await felt()) === '1')
  await tap('Test vibration')
  check('the test is a short one and a long one', (await felt()) === '3' && (await sees(/short buzz, then a long one/)))
  await shot('test')
  check('none is too short for a phone to play', (await page.evaluate(() => window.shortest)) >= 40)

  await page.addInitScript(() => { navigator.vibrate = undefined })
  await page.reload({ waitUntil: 'load' })
  await page.getByRole('switch', { name: 'Reduce motion' }).waitFor()
  check('a phone without it has no switch', (await vibration.count()) === 0)
  await section('Focus')
  await tap(/^Make the bed/)
  check('and everything still works', await page.getByRole('button', { name: /^Make the bed/, pressed: false }).isVisible())
}

/** Turns sounds on, and counts the tones each thing is made of, since nothing here can hear them. */
async function listener(me) {
  const { page, button, check, tap, hold, choose, section, top, shot } = me
  await page.addInitScript(() => {
    window.notes = 0
    const { start } = OscillatorNode.prototype
    OscillatorNode.prototype.start = function (...when) {
      window.notes += 1
      return start.apply(this, when)
    }
    // Listens in on what goes to the speaker, for the one sound that can be cut short.
    const { connect } = AudioNode.prototype
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to === this.context.destination) {
        window.ear ??= new AnalyserNode(this.context)
        connect.call(this, window.ear)
      }
      return connect.call(this, to, ...rest)
    }
    window.loudness = () => {
      if (!window.ear) return 0
      const heard = new Float32Array(window.ear.fftSize)
      window.ear.getFloatTimeDomainData(heard)
      return Math.max(...heard.map(Math.abs))
    }
  })
  await page.reload({ waitUntil: 'load' })
  // Waking the audio takes a moment, so this gives it one.
  const heard = async () => {
    await page.waitForTimeout(400)
    return page.evaluate(() => { const n = window.notes; window.notes = 0; return n })
  }
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Next')
  await tap('Skip for now')
  await tap(/^Home/)
  await tap('Make the bed')
  await tap('Next')
  await tap('Next')
  await me.begin()
  await tap(/^Make the bed/)
  check('silent until turned on', (await heard()) === 0)
  await tap(/^Make the bed/)

  await section('Character')
  await top('Settings')
  const sounds = page.getByRole('switch', { name: 'Sounds' })
  await sounds.scrollIntoViewIfNeeded()
  check('the switch starts off', (await sounds.getAttribute('aria-checked')) === 'false')
  await sounds.tap()
  check('turning it on plays a cast', (await heard()) === 9)
  await shot('switch')
  await section('Focus')
  check('moving around is silent', (await heard()) === 0)
  await tap(/^Make the bed/)
  check('a cantrip has its own', (await heard()) === 8)
  await tap(/^Make the bed/)
  check('undoing is silent', (await heard()) === 0)
  await me.debug('Fill the XP bar')
  check('a level that waits is silent', (await heard()) === 0)
  await tap('Level up')
  check('claiming it is the big one', (await heard()) === 43)
  await tap('Continue')

  if (!(await button(/^Walk 10 minutes/).count())) {
    await tap(/^Prepare a spell/)
    await choose(/^Walk 10 minutes/)
    await tap('Done')
  }
  // Lets the last sound and its echo die away.
  await page.waitForTimeout(3500)
  await heard()
  const loudest = () => page.evaluate(async () => {
    let most = 0
    for (const end = performance.now() + 250; performance.now() < end; await new Promise((r) => setTimeout(r, 20))) most = Math.max(most, window.loudness())
    return most
  })
  const early = hold(/^Walk 10 minutes/, 350)
  await page.waitForTimeout(150)
  const during = await loudest()
  await early
  await page.waitForTimeout(400)
  const after = await loudest()
  check('holding a spell draws breath', during > 0.02, String(during))
  check('letting go early ends it, with no cast', after < during / 10 && (await heard()) === 0, `${during} then ${after}`)
  await hold(/^Walk 10 minutes/)
  check('the last spell of the day has its own', (await heard()) === 22)
  await section('Character')
  await top('Settings')
  await sounds.tap()
  await section('Focus')
  await tap(/^Make the bed/)
  check('turned off, it is silent', (await heard()) === 0)
}

/** Tries every way of not quite holding a spell, then asks for a tap instead. */
async function holder(me) {
  const { page, button, check, tap, hold, choose, section, top, line, sees, shot } = me
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Next')
  await tap('Skip for now')
  await tap(/^Home/)
  await tap('Make the bed')
  await tap('Next')
  await tap('Next')
  await me.begin()
  if (!(await button(/^Walk 10 minutes/).count())) {
    await tap(/^Prepare a spell/)
    await choose(/^Walk 10 minutes/)
    await tap('Done')
  }
  const walk = button(/^Walk 10 minutes/)
  const cast = async () => (await line()) === 'Done. Take a long rest.'
  const place = async () => JSON.stringify(await page.locator('.cantrip').first().boundingBox())
  const before = await place()
  await walk.tap()
  check('a tap casts nothing and says to hold', !(await cast()) && (await sees('Hold to cast')))
  check('without moving anything', (await place()) === before)
  await shot('told')
  await hold(/^Walk 10 minutes/, 200)
  check('letting go early casts nothing', !(await cast()))
  check('two taps that failed offer a tap instead', await button('Switch to tapping').isVisible())
  await shot('offer')

  const { x, y, width, height } = await walk.boundingBox()
  const at = { x: x + width / 2, y: y + height / 2 }
  const touch = await page.context().newCDPSession(page)
  const finger = (type, dx = 0, dy = 0) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: at.x + dx, y: at.y + dy }] })
  for (const [name, dx, dy] of [['scrolling', 0, -60], ['sliding sideways', 60, 0]]) {
    await finger('touchStart')
    for (let i = 1; i <= 6; i++) await finger('touchMove', (dx * i) / 6, (dy * i) / 6)
    await page.waitForTimeout(700)
    await finger('touchEnd')
    check(`${name} from a spell doesn't cast it`, !(await cast()))
  }
  await page.evaluate(() => window.scrollTo(0, 0))

  await finger('touchStart')
  await page.waitForTimeout(250)
  check('the orb fills while it is held', (await page.locator('.charging').count()) === 1)
  await shot('charging')
  await page.waitForTimeout(400)
  check('a full hold casts before the finger lifts', await cast())
  await page.waitForTimeout(700)
  await finger('touchEnd')
  await page.waitForTimeout(200)
  check('and a long one is not undone by letting go', await cast())
  check('nor does it select any words', (await page.evaluate(() => getSelection().toString())) === '')
  await shot('cast')
  await walk.tap()
  check('a tap undoes it', !(await cast()))

  // Chromium drops a Space pressed within moments of a finger tap, on any button.
  await page.waitForTimeout(400)
  await walk.focus()
  await page.keyboard.press('Enter')
  check('a keyboard needs one press', await cast())
  await page.keyboard.press('Space')
  check('and one to undo', !(await cast()))
  // What a screen reader sends: a click that no finger made.
  await walk.evaluate((el) => el.click())
  check('so does a screen reader', await cast())
  await walk.tap()

  await tap(/^Make the bed/)
  check('a cantrip is still a tap', await sees('1 of 1 done'))
  await section('Character')
  await top('Settings')
  const setting = page.getByRole('switch', { name: 'Hold to cast' })
  check('holding has a switch, on to start with', await setting.isChecked())
  await setting.scrollIntoViewIfNeeded()
  await shot('setting')
  await section('Focus')
  await walk.tap()
  await page.waitForTimeout(100)
  await walk.tap()
  await tap('Switch to tapping')
  await walk.tap()
  check('taking the offer makes a tap enough', await cast())
  await walk.tap()
  await page.reload({ waitUntil: 'load' })
  await walk.tap()
  check('also after a refresh', await cast())
}

/** Plans less than there is room for, then takes a day off, and another when a day turns out badly. */
async function resting(me) {
  const { page, button, check, tap, hold, choose, section, top, line, sees, debug, levelUp, shot } = me
  const main = () => page.locator('main').innerText()
  // It moves there just after the tap.
  const atHeading = () => page.waitForFunction(() => scrollY === 0 && document.activeElement.className === 'day-line', null, { timeout: 1000 }).then(() => true, () => false)
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Read 10 pages')
  await tap('Next')
  await tap('Skip for now')
  await tap(/^Home/)
  await tap('Make the bed')
  await tap('Next')
  await tap('Next')
  await me.begin()
  await levelUp(3)
  await tap(/^Prepare a spell/)
  check('the sheet says fewer is fine', await sees('Choose up to 3 spells. Fewer is fine.'))
  await choose(/^Walk 10 minutes/)
  check('and that one is enough', await sees('1 prepared. Stop here, or add up to 2 more.'))
  await shot('sheet')
  await tap('Done')
  check('a day with room left has no empty slot', (await button('Prepare another').isVisible()) && !/free/.test(await main()))
  await shot('room-left')

  await top('Tomorrow')
  await shot('tomorrow')
  await tap('Make tomorrow a rest day')
  check('tomorrow can be a rest day', (await line()) === 'A day to rest' && (await sees('+2 XP')))
  check('it starts from the heading', await atHeading())
  await tap('Undo rest day')
  check('undoing it opens the day again', (await line()) === 'Tomorrow is wide open' && !(await main()).includes('+2 XP'))
  await tap('Make tomorrow a rest day')
  await shot('tomorrow-rest')

  await top('Today')
  await tap('Make today a rest day')
  check('today can be one too, and lists nothing', (await line()) === 'A day to rest' && !(await main()).includes('Walk 10 minutes'))
  await shot('today-rest')
  await tap('Undo rest day')
  check('undoing it brings the spell back', (await line()) === '1 spell for today' && (await sees('Walk 10 minutes')))

  await debug('Next day')
  check('the rest day comes', (await line()) === 'A day to rest')
  check('and small things are folded away', !(await button(/^Make the bed/).isVisible()))
  await page.getByText('Cantrips and quests').tap()
  await tap(/^Make the bed/)
  await tap('Prepare a spell anyway')
  await choose(/^Read 10 pages/)
  await tap('Done')
  await hold(/^Read 10 pages/)
  check('a spell can still be cast', (await line()) === 'A day to rest' && (await button(/^Read 10 pages/, true).getAttribute('aria-pressed')) === 'true')
  await shot('cast-anyway')
  await section('Spellbook')
  check('the Spellbook leaves the day alone', await sees(/^Preparing for tomorrow · /))
  await section('Character')
  await top('Progress')
  check('Progress marks the rest', await sees('Rest days'))
  await shot('progress')
}

/** Follows the quest new players get, by doing things and by being shown where, then deletes it. */
async function explorer(me) {
  const { page, button, check, tap, hold, choose, section, sees, shot } = me
  const done = () => page.evaluate(() => {
    const quest = JSON.parse(localStorage.getItem('spell-slots/v2')).quests.find((q) => q.id === 'intro')
    return quest ? quest.groups.flatMap((g) => g.tasks).filter((t) => t.doneOn).map((t) => t.id.replace('intro-', '')).join() : 'gone'
  })
  const list = () => tap(/Learn the ropes/)
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Next')
  await tap('Prepare a spell 1 slot free')
  await page.getByRole('dialog').getByRole('button', { name: 'Walk 10 minutes' }).tap()
  await choose('Done')
  await tap('Next')
  await tap('Skip for now')
  await tap('Next')
  check('setup’s look at the skill tree doesn’t count', !(await sees('Learn the ropes')))
  await tap('Go to Focus')
  await shot('start')
  check('it is only offered, with nothing else in the way', (await done()) === 'gone' && (await button('Accept quest').isVisible()) && !(await sees('Side quest, if you want one')))
  await tap('Accept quest')
  check('taking it puts it on Focus with nothing done', (await sees(/9 tasks to do/)) && (await done()) === '')
  await tap('Check this box')
  await button(/^Cast a spell/).waitFor()
  check('its first box is checked by hand', (await done()) === 'box')
  await hold(/^Walk 10 minutes/)
  await button(/^Prepare a spell for tomorrow|^Cast a cantrip/).waitFor()
  check('casting completes its step', (await done()) === 'box,cast')
  await list()
  await shot('list')
  check('no other step can be checked by hand', (await page.locator('dialog [aria-pressed]').count()) === 1)
  await choose('Show me: Visit the skill tree')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  check('it shows the skill tree', (await done()) === 'box,cast,tree' && (await button('Skill tree').getAttribute('aria-pressed')) === 'true')
  check('and keeps the keyboard’s place', await page.evaluate(() => document.activeElement !== document.body))
  await section('Focus')
  await list()
  await choose('Show me: See what earned you XP')
  await page.getByRole('dialog', { name: 'XP log' }).waitFor()
  check('it opens the XP log', (await done()) === 'box,cast,tree,xp')
  await page.keyboard.press('Escape')
  await list()
  await choose('Show me: Prepare a spell for tomorrow')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  check('it goes to Tomorrow', (await button(/^Tomorrow/).getAttribute('aria-pressed')) === 'true')
  await section('Focus')
  await list()
  await choose('Delete quest')
  await choose('Delete it, but keep the XP')
  check('deleting it takes it off Focus', !(await sees(/Learn the ropes/)) && (await done()) === 'gone')
  await page.reload()
  check('and it stays gone', !(await sees(/Learn the ropes/)))
  await section('Character')
  await tap('Messages')
  await tap(/^Learn the ropes/)
  await choose('Accept quest')
  check('it can be taken again from Messages', (await sees(/Learn the ropes · /)) && !(await done()).includes('cast'))
}

/** Has gifts to buy: makes a quest, does it out of order over a few days, sets it aside, and finishes it. */
async function quester(me) {
  const { page, button, check, tap, choose, section, top, sees, debug, shot } = me
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('spell-slots/v2')))
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Next')
  await tap('Skip for now')
  await tap('Skip for now')
  await tap('Next')
  await me.begin()
  await section('Spellbook')
  await top('Quests')
  await tap(/^Quest /)
  await tap(/^Shop for gifts/)
  await tap('Next')
  check('asks for someone first', await sees('Add at least one person first.'))
  await page.getByLabel('Add a person').fill('Ana')
  await tap('Add')
  await page.getByLabel('Add a person').fill('Ben')
  await tap('Next')
  await shot('tasks')
  await page.getByRole('checkbox', { name: 'Wrap it' }).tap()
  await tap('Next')
  check('a name typed but not added still counts', await page.getByRole('dialog').getByRole('heading', { name: 'Ben' }).isVisible())
  await tap('Remove Ben: Choose a gift')
  await page.getByLabel('Add to Ben').fill('Ask what Ben likes')
  await choose('Back')
  await tap('Next')
  check('going back and on keeps the edits', await sees('Ask what Ben likes'))
  await tap('Create quest')
  check('the quest is kept with what was typed last', (await sees('4 tasks to do')) && (await state()).quests.find((q) => q.name === 'Gift shopping').groups[1].tasks.length === 2)
  check('nothing can be ticked in the Spellbook', (await page.locator('main [aria-pressed]:not(.segments *)').count()) === 0)

  await section('Focus')
  await tap('Ana: Choose a gift')
  const box = button('Ana: Choose a gift')
  check('a ticked task stays a moment', (await box.getAttribute('aria-pressed')) === 'true')
  await box.tap()
  check('so a slip can be undone there', (await state()).days[(await state()).today].extras.length === 0)
  await box.tap()
  await button('Ana: Buy it').waitFor()
  check('then the next one takes its place', true)
  await tap(/^Ana: Buy it Gift shopping/)
  await choose('Ask what Ben likes')
  await shot('list')
  await choose('Done')
  check('any task can be done from the list', (await sees(/2 of 4 done/)) && (await state()).xp >= 4)
  await page.reload()
  check('a refresh keeps it', await sees(/2 of 4 done/))

  await debug('Next day')
  await tap(/^Ana: Buy it Gift shopping/)
  await page.getByRole('dialog').getByRole('button', { name: 'Choose a gift' }).tap({ force: true })
  check('an earlier day can’t be undone', (await state()).quests.find((q) => q.name === 'Gift shopping').groups[0].tasks[0].doneOn !== null)
  await choose('Done')
  await section('Spellbook')
  await top('Quests')
  await tap('Edit Gift shopping')
  await page.getByLabel('Add to Ben').fill('Write a card')
  await choose('Set aside')
  check('setting aside keeps what was typed', (await state()).quests.find((q) => q.name === 'Gift shopping').groups[1].tasks.length === 3)
  await section('Focus')
  check('one set aside leaves today', !(await sees(/Gift shopping/)))
  await section('Spellbook')
  await top('Quests')
  await tap('Edit Gift shopping')
  await choose('Bring back')
  await section('Focus')
  await tap('Ana: Buy it')
  await button('Ben: Buy it').tap()
  await button('Ben: Write a card').tap()
  await page.locator('small', { hasText: 'Quest complete' }).waitFor()
  await shot('finished')
  check('the last task finishes it', (await state()).accomplishments.some((a) => a.kind === 'quest'))
  await debug('Next day')
  check('and it is gone the next day', !(await sees(/Gift shopping/)))
  await section('Spellbook')
  await top('Quests')
  await page.getByText('Finished (1)').tap()
  await tap(/^Gift shopping/)
  await tap('Delete quest')
  await tap('Delete it, but keep the XP')
  check('it can be deleted', (await state()).quests.length === 0)
}

/** Follows a plan and a month side by side, takes a day off, and ends one. */
async function campaigner(me) {
  const { page, check, tap, hold, choose, section, top, sees, debug, levelUp, shot } = me
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('spell-slots/v2')))
  await tap('Get started')
  await tap('Skip for now')
  await tap('Walk 10 minutes')
  await tap('Next')
  await tap('Skip for now')
  await tap('Skip for now')
  await tap('Next')
  await me.begin()
  await levelUp(2)
  await section('Spellbook')
  await top('Quests')
  await tap(/^Campaign/)
  await shot('choosing')
  await choose(/^A calmer house/)
  await shot('plan')
  await choose('Start today')
  check('a plan says which day is next', await sees('Next up: day 1 of 14'))
  await tap(/^Campaign/)
  await choose(/^A month of one thing/)
  await choose('Start today')
  check('asks for a spell first', await sees('Pick a spell or ward first.'))
  await choose('Back')
  await choose(/^A dry month/)
  await shot('month')
  await choose('Start today')
  check('a new month says when it ends', await sees(/· Until/))
  await shot('under-way')
  check('nothing can be completed in the Spellbook', (await page.locator('main [aria-pressed]:not(.segments *)').count()) === 0)

  await section('Focus')
  check('both are prepared', (await sees('A calmer house, day 1')) && (await sees(/^A dry month/)))
  await hold(/^Take out all the trash/)
  await shot('focus')
  await top('Tomorrow')
  check('the next day is ready for tomorrow', await sees('Clear the space by the front door'))
  await shot('tomorrow')
  await top('Today')

  await debug('Next day', 3)
  check('days off change nothing', await sees('A calmer house, day 2'))
  await hold(/^No alcohol A dry month/)
  await tap(/^Change Clear the space/)
  await choose('Skip today')
  check('one can be skipped for today', !(await sees('A calmer house, day 2')))
  await section('Spellbook')
  await top('Quests')
  await tap('Open A calmer house')
  await choose('Prepare for today')
  check('the map marks the day that is next', (await page.locator('.map [aria-current="step"]').getAttribute('aria-label')) === 'Day 2, next')
  check('the map shows nothing missed after days off', (await page.locator('.map .is-done').count()) === 1 && !(await sees(/missed/i)))
  await choose('Day 5')
  check('a stop shows what its day holds', await sees('Vacuum the living room'))
  await shot('running')
  await choose('Day 2, next')
  await choose('Leave out Clear the space by the front door')
  await page.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).tap()
  check('a step can be left out', await sees('Next up: day 3 of 14'))
  check('a month counts the days held', await sees(/1 day held · Until/))
  await tap('Open A dry month')
  await shot('days-held')
  await tap('End campaign')
  await tap('End it, but keep what you did')
  check('ending one keeps its days', (await state()).runs[1].leftOn !== null && (await me.button('Open A dry month').count()) === 0)
  await page.reload()
  await section('Focus')
  check('and stops preparing it', !(await state()).days[(await state()).today].items.some((i) => i.ward && !i.done))

  await section('Spellbook')
  await top('Quests')
  await tap(/^Campaign/)
  await choose(/^House reset/)
  await shot('week')
  check('says what starting it ends', await sees(/If you start today, A calmer house will end/))
  await choose('Start today')
  check('a week says which day is next', await sees('Next up: day 1 of 7'))
  await section('Focus')
  await shot('week-on-focus')
  await tap(/^Change Take out all the trash/)
  check('a step shows its smaller version', await sees('Smaller version: Empty the fullest one'))
  await shot('smaller')
  await choose('Close')
  await section('Spellbook')
  await top('Quests')
  await tap(/^Campaign/)
  await choose(/^A calmer house/)
  await choose('Start over')
  check('a plan can start over', await sees('Next up: day 1 of 14'))

  await tap(/^Campaign/)
  await choose(/^First 5K/)
  await shot('runs')
  check('says when to see a doctor first', await sees(/talk to a doctor before the first run/))
  await choose('Start today')
  check('counts runs, not days', await sees('Next up: run 1 of 24'))
  await section('Focus')
  await tap(/^Change 6 rounds: run 1 minute/)
  await page.getByText('How to do any run').tap()
  check('the guide opens from Focus', await sees('Start with 5 minutes of brisk walking.'))
  await shot('guide')
  await choose('Close')
  await hold(/^6 rounds: run 1 minute/)
  await top('Tomorrow')
  check('the day after a run is left free', !(await sees(/^7 rounds: run 1 minute/)))
  await section('Spellbook')
  await top('Quests')
  check('says when the next run is', await sees(/^Campaign · Next up: run 2 of 24, any time from /))
  await tap(/^Campaign/)
  await choose(/^Home for dinner/)
  await page.getByText('Dinners 1 to 5: the basics').tap()
  await shot('recipes')
  await choose('Close')
  const here = page.getByRole('button', { name: /^It’s .* where I am$/ })
  const before = await here.innerText()
  await here.scrollIntoViewIfNeeded()
  await shot('board')
  await here.tap()
  check('the board turns to the other season', (await here.innerText()) !== before && (await state()).settings.southern)
}

/** On a computer, whose browser has the call but nothing to shake. */
async function atDesk() {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 } })
  const page = await context.newPage()
  await page.goto(ORIGIN, { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Get started' }).click()
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('button', { name: 'Walk 10 minutes' }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Go to Focus', exact: true }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Character' }).click()
  await page.locator('.segments').first().getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('switch', { name: 'Reduce motion' }).waitFor()
  results.push(['at-desk: a computer has no Vibration switch', (await page.getByRole('switch', { name: 'Vibration' }).count()) === 0, ''])
  await context.close()
}

try {
  if (SHOTS) mkdirSync(SHOTS, { recursive: true })
  await waitForServer()
  browser = await chromium.launch({ executablePath: CHROMIUM })
  const people = [
    ['newcomer', newcomer],
    ['hurried', hurried],
    ['own-thing', ownThing],
    ['resting', resting],
    ['explorer', explorer],
    ['quester', quester],
    ['campaigner', campaigner],
    ['returning', returning],
    ['regular', regular],
    ['holding-off', holdingOff],
    ['refresher', refresher],
    ['curious', curious, 'no-preference'],
    ['keeper', keeper],
    ['sipper', sipper],
    ['sharer', sharer],
    ['daily', daily],
    ['buzzed', buzzed],
    ['listener', listener],
    ['holder', holder, 'no-preference'],
  ]
  const unknown = ONLY.filter((name) => !people.some(([known]) => known === name))
  if (unknown.length > 0) throw new Error(`Nobody is called ${unknown.join(', ')}. There is ${people.map(([name]) => name).join(', ')}.`)
  const wanted = ONLY.length === 0 ? people : people.filter(([name]) => ONLY.includes(name))
  await Promise.all([...wanted.map((who) => person(...who)), ...(ONLY.length === 0 || ONLY.includes('buzzed') ? [atDesk()] : [])])
} finally {
  await browser?.close()
  server.kill()
}

for (const [name, ok, detail] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `\n        ${detail}`}`)
const failed = results.filter(([, ok]) => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
