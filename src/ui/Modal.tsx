import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface ModalProps {
  /** Read out by a screen reader when it opens. */
  label: string
  className?: string
  onClose: () => void
  /** Whether a tap on the space around it closes it too. */
  tapOutside?: boolean
  children: ReactNode
}

/**
 * Anything that opens over the page. It is the browser's own dialog, so Escape and
 * Android's Back close the one on top, nothing behind it can be reached, and focus
 * returns to where it was.
 */
export function Modal({ label, className = '', onClose, tapOutside = false, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const pressedOutside = useRef(false)

  // Held in a ref so a re-render never reopens it or moves focus.
  const close = useRef(onClose)
  close.current = onClose

  // A layout effect, so its cleanup runs while the dialog is still on the page and can hand focus back.
  useLayoutEffect(() => {
    const el = dialog.current!
    const onClosed = (e: Event) => {
      // Still open means it was closed and reopened at once, as React's strict mode does in development.
      if (e.target === el && !el.open) close.current()
    }
    el.addEventListener('close', onClosed)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    el.showModal()
    // The dialog itself, so a phone's keyboard doesn't open over the choices.
    el.focus()
    return () => {
      el.removeEventListener('close', onClosed)
      el.close()
      document.body.style.overflow = previous
    }
  }, [])

  return createPortal(
    <dialog
      className={`scrim ${className}`}
      ref={dialog}
      tabIndex={-1}
      aria-label={label}
      onPointerDown={(e) => {
        pressedOutside.current = e.target === e.currentTarget
      }}
      onClick={(e) => {
        // Both ends of the tap, so dragging out of a text box doesn't close it.
        if (tapOutside && pressedOutside.current && e.target === e.currentTarget) onClose()
      }}
    >
      {children}
    </dialog>,
    document.body,
  )
}
