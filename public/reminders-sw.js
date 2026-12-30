// Shows a reminder when one arrives. Part of the service worker (vite.config.ts brings it in).
// What it says is worked out by the app and kept on this device (src/remind.ts), because the
// server doesn't know. A push only holds the reminder's id.

const REMINDERS = 'spell-slots-reminders'
const TEST = { title: 'Reminders work', body: 'Yours will show up like this.' }

/** One that was turned off or removed while the server couldn't be told. */
const OFF = { title: 'You turned this reminder off', body: 'Open the app while you’re online and it won’t come again.' }

/** What was kept here is missing, so there is nothing better to say. */
const LOST = { title: 'Your spellbook is open', body: 'Tap to see your day.' }

const localDate = () => {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

async function show(id) {
  const kept = await caches.open(REMINDERS).then((c) => c.match(new URL('kept-reminders', self.registration.scope))).then((r) => r?.json()).catch(() => null)
  const days = kept?.lines?.[id]
  const line = id === 'test' ? TEST : days?.[localDate()] ?? days?.later
  // Browsers take permission away from a site that gets something and shows nothing.
  const { title, body } = line ?? (kept?.lines ? OFF : LOST)
  await self.registration.showNotification(title, {
    body,
    // A second copy takes the place of the first, and yesterday's makes way for today's.
    tag: id,
    icon: 'icons/icon-192.png',
    badge: 'icons/badge.png',
  })
}

self.addEventListener('push', (event) => {
  let id = ''
  try {
    id = event.data.json().id
  } catch {
    // Not one of ours.
  }
  event.waitUntil(show(id))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const app = `${self.registration.scope}app/`
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((open) => {
      const already = open.find((c) => c.url.startsWith(app))
      return already ? already.focus() : self.clients.openWindow(app)
    }),
  )
})
