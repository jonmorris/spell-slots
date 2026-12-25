import { useState } from 'react'
import { milestoneProgress, nextSteps } from '../game/longterm'
import { newId } from '../game/state'
import { practiceDates } from '../game/practice'
import type { Campaign, Milestone } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { SpellPicker } from './SpellPicker'

export function Campaigns() {
  const { state, dispatch } = useGame()
  const [open, setOpen] = useState<string | null>(null)
  const campaign = state.campaigns.find((c) => c.id === open)

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Campaigns</h2>
      </div>
      {state.campaigns.map((c) => (
        <button className="book-entry" key={c.id} onClick={() => setOpen(c.id)}>
          <span className="book-body">
            <span className="book-name">{c.name}</span>
            <span className="section-note">
              {c.milestones.filter((m) => m.doneOn).length} of {c.milestones.length} milestones{c.doneOn ? ' · finished' : ''}
            </span>
          </span>
        </button>
      ))}
      <InlineAdd
        label="Start a campaign"
        onAdd={(name) => {
          const id = newId()
          dispatch({ type: 'saveCampaign', campaign: { id, name, startedOn: state.today, milestones: [], doneOn: null } })
          setOpen(id)
        }}
      />
      {campaign ? <CampaignSheet campaign={campaign} onClose={() => setOpen(null)} /> : null}
    </section>
  )
}

function CampaignSheet({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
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
              Delete, keeping its spells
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
        {m.byHand && m.doneOn === state.today ? (
          <button className="btn ghost small" onClick={() => onChange({ byHand: false })}>Undo</button>
        ) : null}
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
        <label htmlFor={`needed-${m.id}`}>Casts needed</label>
        <input
          id={`needed-${m.id}`}
          type="number"
          min={1}
          value={m.needed}
          onChange={(e) => onChange({ needed: Math.max(1, Math.round(Number(e.target.value)) || 1) })}
        />
      </div>
      <div className="danger-zone">
        <button className="btn small" onClick={() => onChange({ byHand: true })}>Mark done</button>
        <button className="btn ghost small" onClick={onRemove}>Remove</button>
      </div>
    </details>
  )
}

function InlineAdd({ label, onAdd, disabled }: { label: string; onAdd: (name: string) => void; disabled?: boolean }) {
  const [text, setText] = useState('')
  return (
    <form
      className="inline-add"
      onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim() || disabled) return
        onAdd(text)
        setText('')
      }}
    >
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`${label}…`} aria-label={label} enterKeyHint="done" />
      <button className="btn small" type="submit" disabled={!text.trim() || disabled}>
        Add
      </button>
    </form>
  )
}
