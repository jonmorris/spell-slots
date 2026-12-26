import { useEffect } from 'react'

/**
 * Many buttons go away once pressed, such as "Start over" or "Archive". Focus would go with
 * them, and a screen reader would lose its place. This hands it to the closest thing around
 * the button that is still there, or to the page.
 */
export function useKeepFocus() {
  useEffect(() => {
    // What had focus last and everything around it, in the open pop-up and on the page behind it.
    let inside: Element[] = []
    let onPage: Element[] = []

    const remember = (e: FocusEvent) => {
      const around: Element[] = []
      for (let el = e.target as Element | null; el && el !== document.body; el = el.parentElement) around.push(el)
      inside = around
      if (!around.some((el) => el.tagName === 'DIALOG')) onPage = around
    }

    // Something can also be hidden with its place kept. The browser only notices that a moment later.
    const there = (el: Element) => el.isConnected && getComputedStyle(el).visibility !== 'hidden'

    const recover = () => {
      const at = document.activeElement
      if (inside.length === 0 || there(inside[0]) || (at && at !== document.body && there(at))) return
      const dialog = document.querySelector('dialog[open]')
      const next = [...inside, ...onPage, document.querySelector('main')].find((el): el is HTMLElement =>
        el instanceof HTMLElement && there(el) && el.getClientRects().length > 0 && el.id !== 'root' && (!dialog || dialog.contains(el)))
      if (!next) return
      if (!next.matches('button, a, input, select, textarea, [tabindex]')) next.tabIndex = -1
      next.focus({ preventScroll: true })
    }

    document.addEventListener('focusin', remember)
    const changes = new MutationObserver(recover)
    changes.observe(document.body, { childList: true, subtree: true, attributeFilter: ['class'] })
    return () => {
      document.removeEventListener('focusin', remember)
      changes.disconnect()
    }
  }, [])
}
