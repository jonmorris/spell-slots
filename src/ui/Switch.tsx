import type { ReactNode } from 'react'

interface SwitchProps {
  label: string
  note?: ReactNode
  on: boolean
  disabled?: boolean
  onChange: (on: boolean) => void
}

export function Switch({ label, note, on, disabled, onChange }: SwitchProps) {
  return (
    <div className="switch-row" data-off={disabled || undefined}>
      <span className="switch-text">
        <b>{label}</b>
        {note ? <span>{note}</span> : null}
      </span>
      <button className="switch" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} />
    </div>
  )
}
