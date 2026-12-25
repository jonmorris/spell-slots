import type { ReactNode } from 'react'
import { CloseIcon } from './icons'
import { Modal } from './Modal'

interface SheetProps {
  title: string
  subtitle?: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}

/** A bottom sheet. Closes on its Close button, a tap outside, Escape and Android's Back. */
export function Sheet({ title, subtitle, onClose, children, footer }: SheetProps) {
  return (
    <Modal label={title} onClose={onClose} tapOutside>
      <div className="sheet">
        <div className="sheet-grip" />
        <div className="sheet-head">
          <h2 className="sheet-title">{title}</h2>
          <button className="sheet-close" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        {subtitle ? <p className="sheet-sub">{subtitle}</p> : null}
        <div className="sheet-scroll">{children}</div>
        {footer}
      </div>
    </Modal>
  )
}
