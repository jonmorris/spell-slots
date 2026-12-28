import { targetLabel } from '../game/state'
import type { Spell } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { PickList } from './PickList'

interface SpellPickerProps {
  title: string
  subtitle?: string
  spells: Spell[]
  picked: string[]
  onPick: (id: string) => void
  onClose: () => void
}

/** Chooses from saved spells, for anything that isn't preparing a day. */
export function SpellPicker({ title, subtitle, spells, picked, onPick, onClose }: SpellPickerProps) {
  const { state } = useGame()
  const groups = [
    {
      rows: spells.map((s) => ({
        id: s.id,
        name: s.name,
        note: targetLabel(state, s) ?? undefined,
        on: picked.includes(s.id),
        onPick: () => onPick(s.id),
      })),
    },
  ]

  return (
    <Sheet
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          <button className="btn primary grow" onClick={onClose}>Done</button>
        </div>
      }
    >
      <PickList label="Find a spell" groups={groups} />
    </Sheet>
  )
}
