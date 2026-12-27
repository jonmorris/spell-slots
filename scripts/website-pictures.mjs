// Takes the pictures of the app that the website shows, src/site/img/, from the real app with
// a made-up character. Look at them after running this, then build again.
// Run: npm run build && npm run website-pictures
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const PORT = 4191
const APP = `http://localhost:${PORT}/app/`
const OUT = 'src/site/img'
// Every picture is the same size, so they look like one phone. At this height every screen
// ends cleanly at the bottom. If you change it, change the height on each picture in the pages too.
const WIDTH = 390
const HEIGHT = 668
const executablePath = [process.env.CHROMIUM_PATH].find((p) => p && existsSync(p))

// One fixed evening, so a picture only changes when the app does.
const NOW = new Date(2027, 0, 14, 19, 0)
const TODAY = '2027-01-14'
const day = (ago) => new Date(Date.UTC(2027, 0, 14 - ago)).toISOString().slice(0, 10)

const SPELLS = [
  ['walk', 'Walk 10 minutes', 'walk'], ['read', 'Read 10 pages', 'read'], ['laundry', 'Do one load of laundry', 'laundry'],
  ['friend', 'Call a friend to catch up', 'call-friend'], ['dinner', 'Cook dinner at home', 'dinner'], ['drawer', 'Clear out one drawer', 'drawer'],
  ['guitar', 'Practice guitar', null], ['alcohol', 'No alcohol', 'no-alcohol', true],
].map(([id, name, catalogId, ward]) => ({ id, name, catalogId, notes: '', createdAt: 0, ...(ward ? { ward } : {}) }))

const prepare = (date, id, done) => {
  const spell = SPELLS.find((s) => s.id === id)
  return { id: date + id, spellId: id, name: spell.name, cue: '', target: null, tier: null, done, doneAt: null, ...(spell.ward ? { ward: true } : {}) }
}
const cantrips = (bed, water) => [
  { cantripId: 'bed', name: 'Make the bed', done: bed, doneAt: null },
  { cantripId: 'water', name: 'Drink a glass of water', done: water > 0, doneAt: null, times: water },
]
/** What was done on earlier days: on most, one to three things, and on some, nothing. */
const HABITS = [['walk', [1, 2, 4, 5, 8, 9, 11, 15, 16, 18, 22, 23]], ['read', [1, 3, 4, 8, 10, 11, 14, 17, 18, 21, 24]], ['guitar', [2, 5, 9, 12, 16, 19, 23]], ['dinner', [3, 4, 10, 15, 17, 22]], ['alcohol', [1, 2, 3, 8, 9, 10, 14, 15, 16]]]
const earlier = Object.fromEntries(Array.from({ length: 25 }, (_, i) => i + 1).map((ago) => {
  const items = HABITS.filter(([, days]) => days.includes(ago)).map(([id]) => prepare(day(ago), id, true))
  return [day(ago), { date: day(ago), extras: [], items, cantrips: items.length ? cantrips(true, 3) : [] }]
}))

/** Tips closed and news read, so no picture shows a tip or a dot. Add new ones from src/game/messages.ts. */
const MESSAGES = ['own-quest', 'campaigns', 'news-messages'].map((id) => ({ id, on: day(20), closed: true }))

const save = (items, more = {}) => ({
  version: 2, balance: 2, onboarded: true, today: TODAY, enrolledOn: day(25), xpFrom: day(25), planWhen: 'evening',
  spells: SPELLS, savedCantrips: ['bed', 'water'],
  cantrips: ['bed', 'water'].map((cantripId) => ({ cantripId, option: null, startsOn: day(25), endsOn: null })),
  days: { ...earlier, [TODAY]: { date: TODAY, extras: [], items, cantrips: cantrips(true, 3) } },
  xp: 760, level: 6, seenLevel: 6, levelLog: [{ level: 6, date: day(2) }], preferredLimit: null, abilities: { records: 'off' },
  milestones: { spells: 1000, days: 1000 }, messages: MESSAGES, settings: { reduceMotion: true }, ...more,
})
/** Without the earlier days, so nothing offers a harder spell over the day's own. */
const fresh = (items, xp = 760) => save(items, { xp, days: { [TODAY]: { date: TODAY, extras: [], items, cantrips: cantrips(true, 3) } } })
/** The earlier days and today, with only the spells. */
const noCantrips = (items) => Object.fromEntries(Object.entries({ ...earlier, [TODAY]: { date: TODAY, extras: [], items } }).map(([date, d]) => [date, { ...d, cantrips: [] }]))
const three = (...done) => ['walk', 'laundry', 'friend'].map((id, i) => prepare(TODAY, id, done[i]))
const RUN = { id: 'k', campaignId: 'kitchen-reset', name: 'Kitchen reset', spellId: null, earlier: [], startsOn: day(5), endsOn: null, filledFor: TODAY, skipped: [], doneOn: null, leftOn: null }
/** The first three days of it, done. */
const STEPS = Object.fromEntries([['empty-sink', 5], ['counters', 4], ['clean-stove', 2]].map(([step, ago]) => [day(ago), {
  date: day(ago), extras: [], cantrips: [],
  items: [{ id: step, spellId: null, name: step, cue: '', target: null, tier: null, done: true, doneAt: null, step, runId: 'k' }],
}]))

const tab = (page, name) => page.getByRole('navigation').getByRole('button', { name }).click()
const button = (page, name, exact = true) => page.getByRole('button', { name, exact }).first().click()
const PICTURES = [
  ['prepare', fresh(three(true, true, true), 740), async (page) => {
    await button(page, 'Tomorrow')
    await button(page, /^Prepare a spell/)
    for (const name of [/^Walk 10 minutes/, /^Do one load of laundry/, /^Call a friend/]) await page.getByRole('dialog').getByRole('button', { name }).click()
    await page.locator('.sheet-scroll').evaluate((list) => list.scrollTo(0, 30)) // So the last row is whole.
  }],
  ['cast', fresh(three(true, false, false), 752)],
  ['rest', fresh(three(true, true, true), 772)],
  ['tree', save([]), async (page) => {
    await tab(page, 'Spellbook')
    await button(page, 'Skill tree')
    await button(page, 'Vitality')
  }],
  // Without cantrips, whose heading would be cut off at the bottom.
  ['progress', save(three(true, false, false), { savedCantrips: [], cantrips: [], days: noCantrips(three(true, false, false)) }), async (page) => {
    await tab(page, 'Character')
    await button(page, 'Progress')
  }],
  ['focus', fresh([prepare(TODAY, 'walk', true), prepare(TODAY, 'read', false), prepare(TODAY, 'alcohol', false)])],
  ['character', save(three(true, false, false), { xp: 640, level: 5, seenLevel: 5, levelLog: [{ level: 5, date: day(2) }] }), async (page) => tab(page, 'Character')],
  ['campaign', save([], { runs: [RUN], days: { ...earlier, ...STEPS } }), async (page) => {
    await tab(page, 'Spellbook')
    await button(page, 'Quests')
    await button(page, 'Open Kitchen reset')
  }],
]

const server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: ['pipe', 'ignore', 'ignore'] })
let browser
try {
  for (let i = 0; i < 40; i++) {
    if (await fetch(APP).then((r) => r.ok, () => false)) break
    await new Promise((r) => setTimeout(r, 250))
  }
  browser = await chromium.launch({ executablePath })
  await Promise.all(PICTURES.map(async ([name, state, open]) => {
    const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2, reducedMotion: 'reduce', serviceWorkers: 'block' })
    await context.addInitScript((s) => localStorage.setItem('spell-slots/v2', s), JSON.stringify(state))
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    await page.clock.setFixedTime(NOW)
    await page.goto(APP)
    if (await page.getByText('The real app is at').count()) throw new Error('This is a preview build. Run npm run build first.')
    await open?.(page)
    await page.waitForTimeout(4000) // Until any XP just given is no longer shown.
    await page.screenshot({ path: `${OUT}/site-${name}.png` })
  }))
} finally {
  await browser?.close()
  server.kill()
}
