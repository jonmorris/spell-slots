/**
 * Asks the browser not to clear the save when the device runs low on space. Browsers decide
 * by themselves, except Firefox, which would show a question out of nowhere, so it isn't asked.
 */
export function keepSaves() {
  if (/firefox/i.test(navigator.userAgent)) return
  navigator.storage?.persist?.().catch(() => {})
}

/** Whether the browser has agreed to keep it. */
export async function savesKept(): Promise<boolean> {
  try {
    return (await navigator.storage?.persisted?.()) ?? false
  } catch {
    return false
  }
}
