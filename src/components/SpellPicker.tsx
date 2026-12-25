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
  onCreate?: (name: string) => void
}

/** Chooses from saved spells, for anything that isn't preparing a day. */
export function SpellPicker({ title, subtitle, spells, picked, onPick, onClose, onCreate }: SpellPickerProps) {
  const { state } = useGame()
  return (
    <Sheet
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={<button className="btn primary wide gap-top" onClick={onClose}>Done</button>}
    >
      <PickList
        label={onCreate ? 'Find or add a spell' : 'Find a spell'}
        groups={[
          {
            rows: spells.map((s) => ({
              id: s.id,
              name: s.name,
              note: targetLabel(state, s) ?? undefined,
              on: picked.includes(s.id),
              onPick: () => onPick(s.id),
            })),
          },
        ]}
        create={onCreate ? { label: (name) => `Add “${name}”`, onCreate } : undefined}
      />
    </Sheet>
  )
}
