import { useEffect, useRef } from 'react'

interface CloseWatcher extends EventTarget {
  destroy: () => void
}

/** Makes Android's Back and Escape leave a full screen view, where the browser supports it. */
export function useBack(onBack: () => void) {
  const back = useRef(onBack)
  back.current = onBack

  useEffect(() => {
    const Watcher = (window as { CloseWatcher?: new () => CloseWatcher }).CloseWatcher
    if (!Watcher) return
    const watcher = new Watcher()
    watcher.addEventListener('close', () => back.current())
    return () => watcher.destroy()
  }, [])
}
