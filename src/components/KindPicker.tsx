import { ABOUT_WARDS } from '../game/wards'
import { Room } from '../ui/Still'

const ABOUT_SPELLS = 'Something to do. Cast it when it’s done.'

/** Chooses whether something new is a thing to do or a thing to hold off from. */
export function KindPicker({ ward, onChange }: { ward: boolean; onChange: (ward: boolean) => void }) {
  return (
    <div className="kind">
      <div className="segments" role="group" aria-label="Kind">
        <button type="button" aria-pressed={!ward} onClick={() => onChange(false)}>Spell</button>
        <button type="button" aria-pressed={ward} onClick={() => onChange(true)}>Ward</button>
      </div>
      <p className="section-note block"><Room of={[ABOUT_WARDS, ABOUT_SPELLS]}>{ward ? ABOUT_WARDS : ABOUT_SPELLS}</Room></p>
    </div>
  )
}
