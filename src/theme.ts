import { useEffect } from 'react'
import type { Theme } from './game/creation'

/** Recolours the whole app, or restores the default colours when given nothing. */
export function useTheme(theme: Theme | undefined) {
  const brand = theme?.brand
  const brand2 = theme?.brand2
  useEffect(() => {
    const root = document.documentElement
    if (!brand || !brand2) return
    root.style.setProperty('--brand', brand)
    root.style.setProperty('--brand-2', brand2)
    root.dataset.themed = 'true'
    return () => {
      root.style.removeProperty('--brand')
      root.style.removeProperty('--brand-2')
      delete root.dataset.themed
    }
  }, [brand, brand2])
}
