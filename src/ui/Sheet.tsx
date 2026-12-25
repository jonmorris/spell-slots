import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Open sheets, oldest first. Escape closes only the one on top. */
const open: object[] = []

interface SheetProps {
  title: string
  subtitle?: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}

/** A bottom sheet. Closes on backdrop click and on Escape, and traps initial focus. */
export function Sheet({ title, subtitle, onClose, children, footer }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null)

  // Held in a ref so a re-render never moves focus away from what is being typed.
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const self = {}
    open.push(self)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open[open.length - 1] === self) close.current()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // The panel itself, so a phone's keyboard doesn't open over the choices.
    panel.current?.focus()
    return () => {
      open.splice(open.indexOf(self), 1)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [])

  return createPortal(
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-grip" />
        <h2 className="sheet-title">{title}</h2>
        {subtitle ? <p className="sheet-sub">{subtitle}</p> : null}
        <div className="sheet-scroll">{children}</div>
        {footer}
      </div>
    </div>,
    document.body,
  )
}
