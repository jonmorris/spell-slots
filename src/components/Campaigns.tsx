import { useState } from 'react'
import { milestoneProgress, nextSteps } from '../game/longterm'
import { newId } from '../game/state'
import { practiceDates } from '../game/practice'
import type { Campaign, Milestone } from '../game/types'
import { useGame } from '../store'
import { InlineAdd } from '../ui/InlineAdd'
import { Sheet } from '../ui/Sheet'
import { SpellPicker } from './SpellPicker'

/** Names a campaign. Its milestones come next. */
export function NewCampaign({ onCreate, onClose }: { onCreate: (id: string) => void; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const [name, setName] = useState('')
  return (
    <Sheet
      title="New campaign"
      subtitle="Name it first. You’ll add milestones next."
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary grow" type="submit" form="campaign-form" disabled={!name.trim()}>Create campaign</button>
        </div>
      }
    >
      <form
        id="campaign-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          const id = newId()
          dispatch({ type: 'saveCampaign', campaign: { id, name: name.trim(), startedOn: state.today, milestones: [], doneOn: null } })
          onCreate(id)
        }}
      >
        <div className="field">
          <label htmlFor="campaign-name">Name</label>
          <input id="campaign-name" type="text" autoComplete="off" value={name} placeholder="Learn 5 songs" onChange={(e) => setName(e.target.value)} enterKeyHint="done" />
        </div>
      </form>
    </Sheet>
  )
}

export function CampaignSheet({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const [confirming, setConfirming] = useState(false)
  const next = state.spells.find((s) => campaign.milestones.some((m) => !m.doneOn && m.spellIds.includes(s.id)) && nextSteps(state).includes(s.id))
  const save = (milestones: Milestone[]) => dispatch({ type: 'saveCampaign', campaign: { ...campaign, milestones } })

  return (
    <Sheet
      title={campaign.name}
      subtitle={campaign.doneOn ? 'Finished.' : next ? `Next: ${next.name}` : 'Add a milestone, then the spells that get you there.'}
      onClose={onClose}
      footer={
        <button className="btn primary wide gap-top" onClick={onClose}>
          Done
        </button>
      }
    >
      {campaign.milestones.map((m) => (
        <MilestoneRow
          key={m.id}
          campaign={campaign}
          milestone={m}
          onChange={(patch) => save(campaign.milestones.map((x) => (x.id === m.id ? { ...x, ...patch } : x)))}
          onRemove={() => save(campaign.milestones.filter((x) => x.id !== m.id))}
        />
      ))}
      {campaign.doneOn ? null : (
        <InlineAdd
          label="Add a milestone"
          onAdd={(name) =>
            save([...campaign.milestones, { id: newId(), name: name.trim(), needed: 1, spellIds: [], doneOn: null, byHand: false }])
          }
        />
      )}
      <div className="danger-zone">
        {confirming ? (
          <>
            <button
              className="btn danger small"
              onClick={() => {
                dispatch({ type: 'deleteCampaign', id: campaign.id })
                onClose()
              }}
            >
              Delete it, but keep the spells
            </button>
            <button className="btn ghost small" onClick={() => setConfirming(false)}>Keep it</button>
          </>
        ) : (
          <button className="btn ghost small" onClick={() => setConfirming(true)}>Delete campaign</button>
        )}
      </div>
    </Sheet>
  )
}

interface MilestoneRowProps {
  campaign: Campaign
  milestone: Milestone
  onChange: (patch: Partial<Milestone>) => void
  onRemove: () => void
}

function MilestoneRow({ campaign, milestone: m, onChange, onRemove }: MilestoneRowProps) {
  const { state, dispatch } = useGame()
  const [adding, setAdding] = useState(false)
  const linked = m.spellIds.flatMap((id) => state.spells.find((s) => s.id === id) ?? [])
  const others = state.spells.filter((s) => !s.archived && !m.spellIds.includes(s.id))
  const castIn = (id: string) => practiceDates(state, id).some((date) => date >= campaign.startedOn)
  const link = (id: string) => {
    const spellIds = [...m.spellIds, id]
    // One cast of each spell finishes it, unless the player asks for more.
    onChange({ spellIds, needed: m.needed === Math.max(1, m.spellIds.length) ? spellIds.length : m.needed })
  }

  if (m.doneOn) {
    return (
      <div className="planned planned-row">
        <b>{m.name}</b>
        <span className="section-note">Done</span>
      </div>
    )
  }

  return (
    <details className="planned">
      <summary>
        <b>{m.name}</b>{' '}
        <span className="section-note">
          {milestoneProgress(state, campaign, m)} of {m.needed}
        </span>
      </summary>
      {linked.map((s) => (
        <div className="planned-row" key={s.id}>
          <span>{s.name}</span>
          {castIn(s.id) ? (
            <span className="section-note">Done</span>
          ) : (
            <button
              className="slot-drop"
              aria-label={`Remove ${s.name} from ${m.name}`}
              onClick={() => onChange({ spellIds: m.spellIds.filter((id) => id !== s.id) })}
            >
              ×
            </button>
          )}
        </div>
      ))}
      {linked.length === 0 ? <p className="section-note block">Add the spells that get you there. Cast them to reach this milestone.</p> : null}
      <button className="btn small" onClick={() => setAdding(true)}>Add a spell</button>
      {adding ? (
        <SpellPicker
          title={`Spells for ${m.name}`}
          spells={[...linked.filter((s) => !castIn(s.id)), ...others]}
          picked={m.spellIds}
          onPick={(id) => (m.spellIds.includes(id) ? onChange({ spellIds: m.spellIds.filter((x) => x !== id) }) : link(id))}
          onCreate={(name) => {
            const id = newId()
            dispatch({ type: 'addSpell', id, spell: { name } })
            link(id)
          }}
          onClose={() => setAdding(false)}
        />
      ) : null}
      <div className="field">
        <label htmlFor={`needed-${m.id}`}>How many casts it takes</label>
        <input
          id={`needed-${m.id}`}
          type="number"
          min={1}
          value={m.needed}
          onChange={(e) => onChange({ needed: Math.max(1, Math.round(Number(e.target.value)) || 1) })}
        />
      </div>
      <div className="danger-zone">
        <button className="btn ghost small" onClick={onRemove}>Remove</button>
      </div>
    </details>
  )
}
