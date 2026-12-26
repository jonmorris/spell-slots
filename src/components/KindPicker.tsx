import { ABOUT_WARDS } from '../game/wards'

/** Chooses whether something new is a thing to do or a thing to hold off from. */
export function KindPicker({ ward, onChange }: { ward: boolean; onChange: (ward: boolean) => void }) {
  return (
    <div className="kind">
      <div className="segments" role="group" aria-label="Kind">
        <button type="button" aria-pressed={!ward} onClick={() => onChange(false)}>Spell</button>
        <button type="button" aria-pressed={ward} onClick={() => onChange(true)}>Ward</button>
      </div>
      {ward ? <p className="section-note block">{ABOUT_WARDS}</p> : null}
    </div>
  )
}
