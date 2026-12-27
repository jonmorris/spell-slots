// Accessibility checks on the built app: an axe scan of every screen and the
// pop-ups on them, and how pop-ups behave from the keyboard. A scan can't find
// everything, so it doesn't replace trying the app with a screen reader.
// Run: npm run build:preview && npm run verify:a11y
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const PORT = 4181
const BASE = process.env.BASE_PATH ?? '/'
const SITE = `http://localhost:${PORT}${BASE}`
const ORIGIN = `${SITE}app/`
const CHROMIUM = [process.env.CHROMIUM_PATH].find((p) => p && existsSync(p))
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

const results = []
const check = (name, ok, detail = '') => results.push([name, Boolean(ok), detail])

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

const ABILITIES = ['records', 'mastery', 'ladders', 'goals', 'interest', 'combinations', 'books', 'challenges', 'campaigns', 'signature', 'archmage']

/** A player partway through, or with everything open. */
function saveAt(level) {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
  const spell = (id, name, catalogId = null) => ({ id, name, catalogId, notes: 'Done when it is done', createdAt: 0 })
  const item = (id, spellId, name, done) => ({ id, spellId, name, cue: 'After dinner', target: null, tier: null, done, doneAt: null })
  // Enough practice for a mastery review to be waiting.
  const earlier = level < 20 ? {} : Object.fromEntries(Array.from({ length: 20 }, (_, i) => {
    const then = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 40 + i)
    const date = `${then.getFullYear()}-${p(then.getMonth() + 1)}-${p(then.getDate())}`
    return [date, { date, extras: [], cantrips: [], items: [item(date, 'b', 'Call the dentist about the appointment', true)] }]
  }))
  return {
    version: 2, onboarded: true, today,
    // Not their first day, which has no side quest.
    enrolledOn: '2026-01-01',
    spells: [spell('a', 'Read five pages'), spell('b', 'Call the dentist about the appointment'), spell('c', 'Walk 10 minutes', 'walk')],
    cantrips: ['bed', 'water'].map((cantripId) => ({ cantripId, option: null, startsOn: today, endsOn: null })),
    days: { ...earlier, [today]: {
      date: today, extras: [],
      items: level > 1 ? [item('i', 'a', 'Read five pages', false), { ...item('j', 'c', 'Walk 10 minutes', true), cheer: 'That one counts' }] : [item('i', 'a', 'Read five pages', false)],
      cantrips: [
        { cantripId: 'bed', name: 'Make the bed', done: false, doneAt: null },
        { cantripId: 'water', name: 'Drink a glass of water', done: true, doneAt: null, times: 7 },
      ],
    } },
    milestones: { spells: 0, days: 0 },
    xp: 0, level, seenLevel: level, levelLog: [{ level, date: today }], preferredLimit: null,
    combinations: [{ id: 'm', name: 'Slow morning', members: [{ kind: 'spell', id: 'b' }, { kind: 'cantrip', id: 'bed' }] }],
    books: [{ id: 'n', name: 'Phone calls and appointments', members: [{ kind: 'spell', id: 'b' }, { kind: 'cantrip', id: 'bed' }] }],
    abilities: level === 20 ? Object.fromEntries(ABILITIES.map((id) => [id, 'on'])) : {},
    settings: { reduceMotion: true },
  }
}

let browser

/**
 * Opens the app on the smallest phone it supports, with a save or as a new player.
 * The page's own policy would keep the scanner out, so it is off here. verify-privacy.mjs checks it.
 */
async function open(save) {
  const context = await browser.newContext({ viewport: { width: 320, height: 640 }, reducedMotion: 'reduce', bypassCSP: true })
  if (save)
    await context.addInitScript((s) => {
      if (!localStorage.getItem('spell-slots/v2')) localStorage.setItem('spell-slots/v2', s)
    }, JSON.stringify(save))
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  await page.goto(ORIGIN, { waitUntil: 'load' })
  return page
}

const section = (page, name) => page.getByRole('navigation').getByRole('button', { name })
const button = (page, name, exact = false) => page.getByRole('button', { name, exact })

async function scan(page, name) {
  await page.waitForTimeout(100)
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ path: AXE })
  const found = await page.evaluate(async () => {
    // Rows partly under the bar at the bottom count as small until they are scrolled to.
    const { violations } = await window.axe.run(document, { rules: { 'target-size': { enabled: false } } })
    return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`)
  })
  check(`${name} passes the scan`, found.length === 0, found.join('\n        '))

  const small = await page.evaluate(() => {
    const inside = document.querySelector('dialog') ?? document
    return [...inside.querySelectorAll('button, a, select, summary, textarea, input:not([type=checkbox], [hidden]), label:has(input)')].flatMap((el) => {
      const box = el.getBoundingClientRect()
      // A switch's tap area reaches past its edge.
      const reach = el.matches('.switch') ? -2 * parseFloat(getComputedStyle(el, '::before').top) : 0
      return box.width === 0 || (box.height + reach >= 44 && box.width >= 44) ? [] : [`${el.className || el.tagName} ${Math.round(box.width)}x${Math.round(box.height)}`]
    })
  })
  check(`${name} has no tap area under 44px`, small.length === 0, small.join(', '))

  const cut = await page.evaluate(async () => {
    const root = document.documentElement
    root.style.fontSize = '200%'
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const wide = [...document.querySelectorAll('body *')].filter((el) => {
      const box = el.getBoundingClientRect()
      // The Progress grid and the Spellbook's filters scroll sideways. The Close button's tap area, an orb's ring, the level's frame and the Level up button hang over the edge on purpose.
      return box.width > 1 && !el.closest('.sr-only, .level-frame, .badge-frame, .grid-scroll, .filters > *') && !el.matches('.sheet-head, .topbar-row.ready, .node-orb, .filters, :has(> .grid-scroll)') && (box.right > innerWidth + 1 || box.left < -1 || (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && getComputedStyle(el).display !== 'inline' && !el.matches('input, select, .switch, svg, svg *')))
    })
    const names = [...new Set(wide.map((el) => `${el.tagName}.${el.getAttribute('class') ?? ''} "${el.textContent.slice(0, 20)}"`))]
    root.style.fontSize = ''
    return names
  })
  check(`${name} fits at double text size`, cut.length === 0, cut.slice(0, 5).join('\n        '))
}

/** The offer of a harder spell, as a line on Today and opened. */
async function harderSpell() {
  const page = await open(saveAt(5))
  await button(page, 'Character').click()
  await button(page, 'Settings').click()
  await button(page, 'Earn a harder spell').click()
  await button(page, 'Focus').click()
  await button(page, 'See it').waitFor()
  await scan(page, 'Today offering a harder spell')
  await button(page, 'See it').click()
  await scan(page, 'a harder spell')
  await button(page, 'Not yet').press('Enter')
  check('answering it keeps the keyboard’s place', await page.evaluate(() => document.activeElement !== document.body))
  await page.context().close()
}

/** Every screen, and what opens from each. */
async function screens(level) {
  const page = await open(saveAt(level))
  const at = (name) => `${name} at level ${level}`
  await scan(page, at('Today'))
  // Twenty earlier days bring one milestone of each kind, shown one after the other.
  if (level === 20) {
    await page.getByRole('heading', { name: '7 days of magic' }).waitFor()
    await button(page, 'Close milestone').press('Enter')
    await page.getByRole('heading', { name: 'Your 10th spell' }).waitFor()
    await button(page, 'Close milestone').press('Enter')
    await page.getByRole('group', { name: 'Milestone' }).waitFor({ state: 'detached' })
    check('closing a milestone keeps the keyboard’s place', await page.evaluate(() => document.activeElement !== document.body))
  }
  // Too short to cast it, so after the second Today offers a tap instead.
  for (let i = 0; i < 2; i++) await button(page, /^Read five pages/).click()
  await button(page, 'Switch to tapping').waitFor()
  await scan(page, at('Today offering a tap'))
  await button(page, 'XP log').click()
  await scan(page, at('the XP log'))
  await page.keyboard.press('Escape')
  await button(page, 'Write your own').click()
  await scan(page, at('writing a side quest'))
  await page.getByLabel('What is it?').fill('Return the package to the shop')
  await page.keyboard.press('Enter')
  await scan(page, at('Today with a side quest'))
  await button(page, 'Change Read five pages').click()
  await scan(page, at('a prepared spell'))
  await button(page, 'Repeat', true).click()
  await button(page, 'Monday').click()
  await scan(page, at('choosing days to repeat'))
  await button(page, 'Monday').click()
  await button(page, 'Edit spell').click()
  await page.getByText('More options').click()
  await scan(page, at('the spell editor'))
  await page.keyboard.press('Escape')
  await button(page, 'Tomorrow').click()
  await scan(page, at('Tomorrow'))
  await button(page, 'Same as today').click()
  await scan(page, at('bringing spells to tomorrow'))
  await page.keyboard.press('Escape')
  check(`${at('Tomorrow')} has what today has`, await page.locator('.slot:not(.empty)').count() === (level > 1 ? 2 : 1))
  check(`${at('Tomorrow')} shows the XP for preparing it`, await page.locator('.xp-earned').getByText('+2 XP').isVisible())
  await scan(page, at('a prepared Tomorrow'))
  await page.locator('.segments').first().getByRole('button', { name: 'Today' }).click()
  if (level > 1) {
    await button(page, 'More for Walk 10 minutes').click()
    await scan(page, at('a cast spell'))
    await button(page, 'Put back').click()
    await page.keyboard.press('Escape')
  }
  await button(page, 'Tomorrow').click()
  // At level 1 today's one spell has filled tomorrow.
  if (level > 1) {
    await button(page, 'Prepare another').click()
    await scan(page, at('preparing'))
    await page.keyboard.press('Escape')
  }

  await section(page, 'Spellbook').click()
  for (const shelf of await page.locator('.segments').first().getByRole('button').allTextContents()) {
    await page.locator('.segments').first().getByRole('button', { name: shelf, exact: true }).click()
    await scan(page, at(`Spellbook, ${shelf},`))
  }
  await page.locator('.segments').first().getByRole('button', { name: /^Spells/ }).click()
  await button(page, 'Cantrips', true).click()
  await scan(page, at('only cantrips'))
  await page.locator('summary', { hasText: 'Home' }).click()
  await scan(page, at('an open cantrip category'))
  await button(page, /^New( spell, ward or cantrip)?$/).click()
  await scan(page, at('writing something new'))
  await page.getByRole('dialog').getByRole('button', { name: /^Cantrip/ }).click()
  await scan(page, at('a new cantrip'))
  await page.getByLabel('Name').fill('Practice one song')
  await button(page, 'Save', true).click()
  // At level 1 there may be no room, which asks what comes off.
  if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape')
  await button(page, /^Practice one song$/).click()
  await scan(page, at('a written cantrip'))
  await page.keyboard.press('Escape')
  await page.locator('.segments').first().getByRole('button', { name: 'Skill tree' }).click()
  await button(page, /^Walk 20 minutes/).click()
  await scan(page, at('a skill tree spell'))
  await page.keyboard.press('Escape')
  await button(page, /^Endurance/).click()
  await scan(page, at('a skill tree book'))
  await page.keyboard.press('Escape')

  await section(page, 'Character').click()
  // The picker only shows when there is more than one frame to pick. See OFFERED in LevelFrame.tsx.
  const frames = await page.getByRole('group', { name: 'Frame' }).getByRole('button').allTextContents()
  if (!frames.length) await scan(page, at('Character'))
  const places = new Set()
  for (const frame of frames) {
    await button(page, frame).click()
    places.add(await page.evaluate(() => ['.hero', '.topbar'].map((s) => {
      const el = document.querySelector(s)
      return `${s} ${el.offsetTop} ${el.offsetHeight}`
    }).join(', ')))
    await scan(page, at(`Character, ${frame},`))
  }
  if (frames.length) check(at('changing the frame moves nothing'), places.size === 1, [...places].join(' | '))
  await button(page, /^Progress/).click()
  await scan(page, at('Progress'))
  // At level 1 nothing has been done yet.
  if (level > 1) {
    const grid = await page.evaluate(() => {
      const scroller = document.querySelector('.grid-scroll')
      const box = scroller.getBoundingClientRect()
      const now = document.querySelector('.grid .now').getBoundingClientRect()
      // In a first week there is nothing earlier to scroll past, so today is in view further left, except on Saturdays.
      const names = document.querySelector('.grid .grid-name').getBoundingClientRect()
      const allInView = scroller.scrollLeft === 0 && now.left >= names.right - 1 && now.right <= box.right + 1
      return { today: Math.abs(now.right - box.right) <= 1 || allInView, page: document.documentElement.scrollWidth <= innerWidth }
    })
    check(`${at('the Progress grid')} opens on today`, grid.today)
    check(`${at('the Progress grid')} scrolls without moving the page`, grid.page)
  }
  if (level === 20) {
    check('challenges are not managed on Character', (await button(page, /^(Start|Leave) /).count()) === 0)
    await section(page, 'Spellbook').click()
    check('a waiting review is marked on the Spellbook tab', await section(page, 'Spellbook').getByRole('img', { name: 'Spell to review' }).isVisible())
    check('and counted on Spells', await button(page, 'Spells (1)').isVisible())
    await button(page, /^Slow morning/).click()
    await scan(page, at('a combination'))
    await page.keyboard.press('Escape')
    await button(page, 'Phone calls and appointments').click()
    await scan(page, at('a collection'))
    await button(page, 'All', true).click()
    await button(page, /^Answer for /).click()
    await scan(page, at('a mastery review'))
    check('and can be answered there', await button(page, 'Yes, keep it a spell').isVisible())
    await page.keyboard.press('Escape')
    await page.locator('.segments').first().getByRole('button', { name: 'Quests' }).click()
    await button(page, /^Challenge/).click()
    await scan(page, at('choosing a challenge'))
    check('challenges are started there', (await button(page, /^Start /).count()) > 0)
    await button(page, /^Start Fifty/).click()
    await scan(page, at('choosing the spell for a challenge'))
    await page.getByRole('dialog').last().locator('.pick-row').first().click()
    check('one started is under way', await button(page, /^Leave Fifty/).isVisible())
    await button(page, /^Your own campaign/).click()
    await scan(page, at('a new campaign'))
    await page.getByLabel('Name').fill('Learn five songs')
    await button(page, 'Create campaign').click()
    await page.getByLabel('Add a milestone').fill('First song')
    await page.keyboard.press('Enter')
    await scan(page, at('a campaign'))
    await button(page, 'Done', true).click()
    await scan(page, at('Quests with everything under way'))
    await section(page, 'Character').click()
  }
  await button(page, 'Settings').click()
  await scan(page, at('Settings'))
  if (level < 20) {
    await button(page, 'Fill the XP bar', true).click()
    await scan(page, at('a level waiting'))
    await button(page, 'Level up', true).click()
    await scan(page, at('the level up'))
    await button(page, 'Share', true).click()
    await scan(page, at('sharing a level'))
  }
  await page.context().close()
}

async function setup() {
  const page = await open()
  await scan(page, 'setup, the opening,')
  await button(page, 'Get started').click()
  await scan(page, 'setup, the three kinds,')
  await button(page, 'Skip for now').click()
  await scan(page, 'setup, spells,')
  await button(page, 'Do one load of laundry').click()
  await button(page, 'Next').click()
  await scan(page, 'setup, today,')
  await button(page, 'Skip for now').click()
  await scan(page, 'setup, cantrips,')
  await button(page, /^Home/).click()
  await scan(page, 'setup, an open category,')
  await button(page, 'Skip for now').click()
  await scan(page, 'setup, the spellbook,')
  await button(page, 'Next').click()
  await scan(page, 'setup, what earns XP,')
  await page.context().close()
}

/** The pages beside the app. */
async function otherPages() {
  const page = await open()
  await page.getByRole('link', { name: 'Privacy' }).click()
  await page.getByRole('heading', { name: 'Privacy' }).waitFor()
  await scan(page, 'the privacy page')
  for (const [path, name] of [['404.html', 'a wrong address'], ['', 'the website’s first page'], ['features', 'the features page'], ['spell-slots', 'the page about spell slots'], ['habit-tracker-without-streaks', 'the page about streaks']]) {
    await page.goto(SITE + path)
    await scan(page, name)
  }
  // The three spells on the first page, from the keyboard.
  await page.goto(SITE)
  for (const name of ['Walk 10 minutes', 'Do one load of laundry', 'Call a friend to catch up']) {
    await button(page, name).focus()
    await page.keyboard.press('Enter')
  }
  check('the website’s spells can be cast from the keyboard', (await page.getByRole('status').textContent()) === 'Done. Take a long rest.')
  await scan(page, 'the website’s first page with its spells cast')
  await page.context().close()
}

/** What shows when a screen breaks, and reporting it from there and from Settings. */
async function trouble() {
  const page = await open(saveAt(5))
  await section(page, 'Character').click()
  await button(page, 'Settings').click()
  await button(page, 'Report a problem').click()
  await page.getByLabel('What happened?').fill('It froze when I tapped the tree')
  await scan(page, 'reporting a problem')
  await page.keyboard.press('Escape')
  await section(page, 'Focus').click()
  await page.evaluate(() => { Number.prototype.toLocaleString = () => { throw new TypeError('broken on purpose') } })
  await section(page, 'Character').click()
  await page.getByRole('heading', { name: 'Something went wrong' }).waitFor()
  await scan(page, 'the crash screen')
  await button(page, 'Report a problem').click()
  await scan(page, 'reporting a crash')
  await page.context().close()
}

/** A ward from yesterday still to mark, one held today, and making another. */
async function wards() {
  const save = saveAt(5)
  const d = new Date()
  const y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)
  const p = (n) => String(n).padStart(2, '0')
  const yesterday = `${y.getFullYear()}-${p(y.getMonth() + 1)}-${p(y.getDate())}`
  const item = (id, done) => ({ id, spellId: 'n', name: 'No alcohol', cue: '', target: null, tier: null, ward: true, done, doneAt: null })
  save.spells.push({ id: 'n', name: 'No alcohol', catalogId: null, notes: '', createdAt: 0, ward: true })
  save.days[yesterday] = { date: yesterday, extras: [], cantrips: [], items: [item('x', false)] }
  save.days[save.today].items.push(item('z', true))
  const page = await open(save)
  await scan(page, 'Today with wards')
  await section(page, 'Spellbook').click()
  await scan(page, 'the Spellbook with a ward')
  await button(page, /^New( spell, ward or cantrip)?$/).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Ward/ }).click()
  await scan(page, 'a new ward')
  await page.keyboard.press('Escape')
  await page.locator('.segments').first().getByRole('button', { name: 'Skill tree' }).click()
  await button(page, 'Wards').click()
  await scan(page, 'the Wards branch')
  await button(page, /^No screens for fun/).click()
  await scan(page, 'a locked spell, with a way to say you can do it')
  await page.keyboard.press('Escape')
  await button(page, /^No alcohol on a night out/).click()
  await scan(page, 'a harder ward')
  await page.keyboard.press('Escape')
  await section(page, 'Focus').click()
  await button(page, 'Prepare another').click()
  await button(page, 'New spell').click()
  await button(page, 'Ward', true).click()
  await scan(page, 'preparing a new ward')
  await page.context().close()
}

/** The quest new players get, on Focus and in the Spellbook. */
async function intro() {
  const page = await open(null)
  await button(page, 'Get started').click()
  for (let i = 0; i < 3; i++) await button(page, 'Skip for now').click()
  await button(page, 'Next').click()
  await button(page, 'Go to Focus').click()
  await scan(page, 'Focus with the first quest on offer')
  await button(page, 'Accept quest').click()
  await scan(page, 'Focus with the intro quest')
  await button(page, /Learn the ropes/).click()
  await scan(page, 'the list of the intro quest')
  await button(page, 'Show me: Visit the skill tree').click()
  await section(page, 'Focus').click()
  await button(page, /Learn the ropes/).click()
  await scan(page, 'the intro quest with a step done')
  await button(page, 'Done', true).click()
  await section(page, 'Spellbook').click()
  await page.locator('.segments').first().getByRole('button', { name: 'Quests' }).click()
  await button(page, 'Open Learn the ropes').click()
  await scan(page, 'managing the intro quest')
  await page.keyboard.press('Escape')
  await section(page, 'Character').click()
  await button(page, 'Messages', true).click()
  await scan(page, 'the Messages page')
  await button(page, /^Learn the ropes/).click()
  await scan(page, 'a message')
  await page.context().close()
}

/** Starting a quest from a template and from scratch, doing some of it, and changing it. */
async function quests() {
  const page = await open(saveAt(5))
  await section(page, 'Spellbook').click()
  await page.locator('.segments').first().getByRole('button', { name: 'Quests' }).click()
  await button(page, /^Quest /).click()
  await scan(page, 'choosing a kind of quest')
  await button(page, 'Start from scratch').click()
  await button(page, 'Create quest').click()
  await scan(page, 'a quest with something missing')
  await button(page, 'Back').click()
  await button(page, 'Plan a trip').click()
  await scan(page, 'a question for a quest')
  await button(page, 'Back').click()
  await button(page, 'Shop for gifts').click()
  for (const name of ['Grandma', 'Everyone at the climbing club']) {
    await page.getByLabel('Add a person').fill(name)
    await page.keyboard.press('Enter')
  }
  await scan(page, 'naming people for a quest')
  await button(page, 'Next').click()
  await scan(page, 'choosing tasks for a quest')
  await button(page, 'Next').click()
  await scan(page, 'a new quest before it is saved')
  await button(page, 'Create quest').click()
  await scan(page, 'the Quests page')
  await section(page, 'Focus').click()
  await button(page, 'Grandma: Choose a gift', true).click()
  await scan(page, 'Focus with a quest')
  await button(page, /Gift shopping · 1 of 6 done/).click()
  await scan(page, 'the list of a quest')
  for (const row of await page.locator('dialog .cantrip-main[aria-pressed=false]').all()) await row.scrollIntoViewIfNeeded()
  while (await page.locator('dialog .cantrip-main[aria-pressed=false]').count()) await page.locator('dialog .cantrip-main[aria-pressed=false]').first().click()
  await button(page, 'Done', true).click()
  await page.locator('small', { hasText: 'Quest complete' }).waitFor()
  await scan(page, 'Focus with a finished quest')
  await section(page, 'Spellbook').click()
  await page.locator('.segments').first().getByRole('button', { name: 'Quests' }).click()
  await page.getByText('Finished (1)').click()
  await button(page, /^Gift shopping/).click()
  await scan(page, 'a finished quest')
  await page.context().close()
}

/** Choosing campaigns of both kinds, seeing them on Focus, and opening them. */
async function campaigns() {
  const page = await open(saveAt(5))
  const toQuests = async () => {
    await section(page, 'Spellbook').click()
    await page.locator('.segments').first().getByRole('button', { name: 'Quests' }).click()
  }
  const choose = (name) => page.getByRole('dialog').getByRole('button', { name }).click()
  const pick = async (name) => {
    await button(page, /^Campaign/).click()
    await choose(name)
  }
  await toQuests()
  await button(page, /^Campaign/).click()
  await scan(page, 'choosing a campaign')
  await choose(/^A month of one thing/)
  await button(page, 'Start today').click()
  await scan(page, 'a month with no spell picked')
  await button(page, 'Back', true).click()
  await choose(/^A dry month/)
  await scan(page, 'a month before it starts')
  await button(page, 'Start today').click()
  await pick(/^A calmer house/)
  await scan(page, 'a plan before it starts')
  await button(page, 'Start today').click()
  await scan(page, 'the Quests page with campaigns')
  await pick(/^House reset/)
  await scan(page, 'a week that would end another plan')
  await button(page, 'Back', true).click()
  await choose(/^Zero to lifting/)
  await page.getByText('How to squat').click()
  await scan(page, 'a longer plan with its guide open')
  await button(page, 'Close', true).click()
  await button(page, 'Open A calmer house').click()
  await scan(page, 'a plan under way')
  await button(page, 'Day 5', true).click()
  await scan(page, 'another day on the map')
  await button(page, 'End campaign').click()
  await scan(page, 'ending a campaign')
  await button(page, 'Done', true).click()
  await button(page, 'Open A dry month').click()
  await scan(page, 'a month under way')
  await button(page, 'Done', true).click()
  await section(page, 'Focus').click()
  await scan(page, 'Focus with campaigns')
  await page.context().close()
}

/** A rest day chosen for tomorrow, and one for today with something cast on it. */
async function resting() {
  const page = await open(saveAt(5))
  await button(page, 'Tomorrow').click()
  await button(page, 'Make tomorrow a rest day').click()
  await scan(page, 'a rest day tomorrow')
  await page.locator('.segments').first().getByRole('button', { name: 'Today' }).click()
  await button(page, 'Make today a rest day').click()
  await scan(page, 'a rest day today')
  await page.getByText('Cantrips and quests').click()
  await scan(page, 'a rest day with small things open')
  await section(page, 'Character').click()
  await button(page, /^Progress/).click()
  await scan(page, 'Progress with a rest day')
  await page.context().close()
}

/** Sharing the days something was done on, from the spell and with its name taken off. */
async function sharing() {
  const page = await open(saveAt(20))
  await section(page, 'Spellbook').click()
  await button(page, /^Call the dentist/).first().click()
  await scan(page, 'a spell with days to share')
  await button(page, 'Share your 20 days').click()
  await scan(page, 'sharing days')
  check('the picture says what it shows', await page.getByRole('img', { name: 'The picture: 20 days: Call the dentist about the appointment' }).isVisible())
  await page.getByLabel('Name on the picture').fill('')
  check('and nothing more once the name is cleared', await page.getByRole('img', { name: 'The picture: 20 days and counting' }).isVisible())
  await page.keyboard.press('Escape')
  check('closing it goes back to the spell', await button(page, 'Share your 20 days').isVisible())
  await page.context().close()
}

const where = (page) => page.evaluate(() => (document.activeElement.closest('dialog') ? 'inside' : document.activeElement.getAttribute('aria-label') ?? document.activeElement.tagName))

async function popups() {
  const page = await open(saveAt(5))
  const dialog = page.getByRole('dialog')
  const opener = button(page, 'Change Read five pages')

  await opener.click()
  const seen = new Set()
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab')
    seen.add(await where(page))
  }
  // Past the last control focus can go to the browser itself, which reads as the body.
  check('focus never reaches the page behind a pop-up', [...seen].every((w) => w === 'inside' || w === 'BODY'), [...seen].join(', '))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(100)
  check('Escape closes a pop-up', (await dialog.count()) === 0)
  check('focus returns to what opened it', (await where(page)) === 'Change Read five pages', await where(page))

  await opener.click()
  await dialog.getByRole('button', { name: 'Close' }).click()
  check('the Close button closes it', (await dialog.count()) === 0)

  await opener.click()
  await page.mouse.click(180, 20)
  check('a tap outside closes it', (await dialog.count()) === 0)

  await opener.click()
  await page.getByLabel('When').hover()
  await page.mouse.down()
  await page.mouse.move(180, 20)
  await page.mouse.up()
  check('dragging out of a text box does not', (await dialog.count()) === 1)

  await button(page, 'Edit spell').click()
  check('one pop-up can open another', await page.getByRole('dialog', { name: 'Edit spell' }).isVisible())
  await page.keyboard.press('Escape')

  await opener.click()
  await button(page, 'Concentrate on this').click()
  await page.keyboard.press('Escape')
  check('Escape leaves concentrating for Today', await page.getByText('1 of 2 spells cast').isVisible())

  await section(page, 'Character').click()
  await button(page, 'Settings').click()
  await button(page, 'Fill the XP bar', true).click()
  await button(page, 'Level up', true).click()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(100)
  check('Escape closes the level up', (await dialog.count()) === 0)
  await page.context().close()
}

/** Each tip where it comes up: beside a free second slot, and under a finished first quest. */
async function tips() {
  const about = async (name, change) => {
    const save = saveAt(5)
    const day = save.days[save.today]
    change(save, day)
    const page = await open(save)
    await scan(page, name)
    await button(page, 'Close tip').press('Enter')
    await page.waitForTimeout(100)
    check(`closing ${name} keeps the keyboard’s place`, !['BODY', 'HTML'].includes(await where(page)))
    await button(page, /^Cantrips/).click()
    await scan(page, `${name}, closed, with cantrips folded`)
    await page.context().close()
  }
  await Promise.all([
    about('the campaigns tip', (save, day) => { day.items = day.items.slice(0, 1) }),
    about('the tip about quests of their own', (save) => {
      save.quests = [{ id: 'intro', name: 'Learn the ropes', startedOn: save.enrolledOn, aside: false, doneOn: save.today, groups: [{ id: 'intro-day', name: 'First steps', tasks: [{ id: 'intro-box', name: 'Check this box', doneOn: save.today }] }] }]
    }),
  ])
}

/** A button that goes away once pressed must not take a screen reader's place with it. */
async function focusKept() {
  const page = await open(saveAt(5))
  const press = async (target) => {
    await target.focus()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(100)
  }
  const kept = async (name) => check(`focus stays near after ${name}`, !['BODY', 'HTML'].includes(await where(page)), await where(page))

  await press(button(page, /^Accept quest: /))
  await kept('taking a side quest')
  await press(button(page, 'Choose cantrips'))
  check('Choose cantrips opens on cantrips', (await button(page, 'Cantrips', true).getAttribute('aria-pressed')) === 'true')
  await kept('going to another section')
  await section(page, 'Spellbook').click()
  await press(button(page, /^Call the dentist/).first())
  await press(button(page, 'Archive'))
  await kept('a pop-up closes and what opened it is gone')
  await section(page, 'Character').click()
  await button(page, 'Settings').click()
  await press(button(page, 'Start over'))
  await kept('Start over')
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  check('a backup that can’t be read is announced', await page.getByRole('alert').waitFor().then(() => true, () => false))
  await page.context().close()
}

try {
  await waitForServer()
  browser = await chromium.launch({ executablePath: CHROMIUM })
  await Promise.all([setup(), otherPages(), trouble(), popups(), focusKept(), tips(), wards(), intro(), quests(), campaigns(), resting(), sharing(), harderSpell(), screens(5), screens(20)])
} finally {
  await browser?.close()
  server.kill()
}

for (const [name, ok, detail] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `\n        ${detail}`}`)
const failed = results.filter(([, ok]) => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
