/** Where someone is in the app: the section, and the page each section is on. */
const PAGES = {
  tab: ['today', 'spellbook', 'character'],
  day: ['today', 'tomorrow'],
  // 'cantrips' is the Spells page showing only those, so Focus can open it and a refresh keeps it.
  shelf: ['spells', 'cantrips', 'quests', 'tree'],
  page: ['profile', 'progress', 'messages', 'settings'],
} as const

export type Place = { [Part in keyof typeof PAGES]: (typeof PAGES)[Part][number] }
export type Tab = Place['tab']

/** The Focus tab, whose id is still 'today', with every section on its first page. */
export const START: Place = { tab: 'today', day: 'today', shelf: 'spells', page: 'profile' }

const KEY = 'spell-slots/place'

/** The place a saved string describes. Anything this version doesn't know is left at the start. */
export function readPlace(saved: string | null): Place {
  try {
    const kept = Object.entries(JSON.parse(saved ?? '{}')).filter(([part, id]) =>
      (PAGES[part as keyof Place] as readonly unknown[] | undefined)?.includes(id))
    return { ...START, ...Object.fromEntries(kept) }
  } catch {
    return START
  }
}

/** A refresh stays where it was. Opening the app any other way starts on Focus. */
export function firstPlace(): Place {
  const [opened] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  if (opened?.type !== 'reload') return START
  try {
    return readPlace(sessionStorage.getItem(KEY))
  } catch {
    return START
  }
}

export function keepPlace(place: Place) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(place))
  } catch {
    // Without storage, a refresh starts on Focus.
  }
}

/** Makes the next refresh start on Focus. */
export function forgetPlace() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Without storage it does anyway.
  }
}
