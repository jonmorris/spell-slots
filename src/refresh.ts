/**
 * Makes a refresh start at the top and show the newest version.
 *
 * A refresh opens the saved copy at once, so the app works offline, and fetches a newer
 * one behind it. When that arrives, this loads it, unless the app is already in use:
 * reloading then could lose something half typed, so it waits for the next refresh.
 */
export function setUpRefresh() {
  if (import.meta.env.PROD) {
    // It covers the whole site, not only /app/, because copies installed before the app moved
    // there still open the site's first page. See DECISIONS.md, "The website and the app".
    const { BASE_URL } = import.meta.env
    window.addEventListener('load', () => navigator.serviceWorker?.register(`${BASE_URL}sw.js`, { scope: BASE_URL }).catch(() => {}))
  }

  // The browser would put the old scroll position back, on a page that may have changed.
  history.scrollRestoration = 'manual'

  // On a first visit nothing is replaced, so there is nothing to load again.
  if (!navigator.serviceWorker?.controller) return

  let inUse = false
  const used = () => { inUse = true }
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, used, { once: true, capture: true })
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!inUse) location.reload()
  }, { once: true })
}
