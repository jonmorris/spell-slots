interface TierPickerProps {
  label: string
  tiers: string[]
  /** 1 is the easiest. */
  value: number
  onChange: (tier: number) => void
}

/** Steps up and down a list, one at a time, such as a spell's custom tiers. */
export function TierPicker({ label, tiers, value, onChange }: TierPickerProps) {
  const now = Math.min(Math.max(1, value), tiers.length)
  return (
    <div className="field" role="group" aria-label={label}>
      <span className="field-label">{label}</span>
      <div className="stepper">
        <button type="button" className="btn" aria-label="Less" disabled={now <= 1} onClick={() => onChange(now - 1)}>−</button>
        <b aria-live="polite">{tiers[now - 1]}</b>
        <button type="button" className="btn" aria-label="More" disabled={now >= tiers.length} onClick={() => onChange(now + 1)}>+</button>
      </div>
    </div>
  )
}
