import type { ReactNode } from 'react'
import { CloseIcon } from './icons'
import { Modal } from './Modal'

interface SheetProps {
  title: string
  subtitle?: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** It is mostly text to read, so the text itself takes focus and the keyboard can scroll it. */
  textOnly?: boolean
}

/** A bottom sheet. Closes on its Close button, a tap outside, Escape and Android's Back. */
export function Sheet({ title, subtitle, onClose, children, footer, textOnly }: SheetProps) {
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
        <div className="sheet-scroll" {...(textOnly ? { tabIndex: 0, role: 'region', 'aria-label': title } : {})}>{children}</div>
        {footer}
      </div>
    </Modal>
  )
}
