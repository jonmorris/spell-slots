import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { challengeById } from '../game/challenges'
import { formatDay } from '../game/date'
import { challengeName } from '../game/longterm'
import { openQuests, tasksOf } from '../game/quests'
import type { Campaign, Quest } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { CampaignSheet, NewCampaign } from './Campaigns'
import { challengesOffered, NewChallenge } from './Challenges'
import { KindRow, UnderWayRow } from './LongerWork'
import { NewQuest } from './NewQuest'
import { QuestEditor } from './QuestEditor'
import { tally, TaskList } from './Quests'

type Kind = 'quest' | 'campaign' | 'challenge'

/** Where anything longer than a day is started, changed and kept. It is only ever done on Focus. */
export function QuestShelf() {
  const { state, dispatch } = useGame()
  const [starting, setStarting] = useState<Kind | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const quests = openQuests(state)
  // Turning an ability off hides what it made, and keeps it.
  const challenges = abilityOn(state, 'interest') || abilityOn(state, 'challenges') ? state.challenges.filter((r) => !r.doneOn) : []
  const shownCampaigns = abilityOn(state, 'campaigns') ? state.campaigns : []
  const campaigns = shownCampaigns.filter((c) => !c.doneOn)
  const aside = state.quests.filter((q) => q.aside && !q.doneOn)
  const finished = [...state.quests, ...shownCampaigns].filter((q) => q.doneOn).sort((a, b) => b.doneOn!.localeCompare(a.doneOn!))
  const quest = state.quests.find((q) => q.id === openId)
  const campaign = state.campaigns.find((c) => c.id === openId)

  const close = () => setOpenId(null)
  const changeable = (q: Quest) => !q.doneOn || q.doneOn === state.today

  const row = (id: string, name: string, note: string) => (
    <UnderWayRow name={name} note={note} key={id}>
      <button className="btn small" aria-label={`Edit ${name}`} onClick={() => setOpenId(id)}>
        Edit
      </button>
    </UnderWayRow>
  )
  const questRow = (q: Quest) => row(q.id, q.name, `Quest · ${tally(tasksOf(q))}`)
  const campaignRow = (c: Campaign) =>
    row(c.id, c.name, `Campaign · ${c.milestones.filter((m) => m.doneOn).length} of ${c.milestones.length} milestones`)

  const ways: [Kind, string, string][] = [['quest', 'Quest', 'A list of tasks you do once, such as for a trip']]
  if (abilityOn(state, 'campaigns')) ways.push(['campaign', 'Campaign', 'Milestones, reached by casting spells'])
  if (challengesOffered(state).length > 0) ways.push(['challenge', 'Challenge', 'A number of casts to reach, with no deadline'])

  return (
    <>
      <p className="day-sub">For anything longer than a day. Do it on Focus.</p>
      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Under way</h2>
        </div>
        {quests.length + campaigns.length + challenges.length === 0 ? <p className="empty-note">The quest board is clear. Start one when something comes up.</p> : null}
        {quests.map(questRow)}
        {campaigns.map(campaignRow)}
        {challenges.map((run) => {
          const spell = state.spells.find((s) => s.id === run.spellId)
          return (
            <UnderWayRow name={challengeById(run.challengeId)?.name ?? 'Challenge'} note={spell ? `Challenge · ${spell.name}` : 'Challenge'} key={run.id}>
              <button className="btn small" aria-label={`Leave ${challengeName(state, run)}`} onClick={() => dispatch({ type: 'leaveChallenge', id: run.id })}>
                Leave
              </button>
            </UnderWayRow>
          )
        })}
      </section>

      {/* A list with one choice in it would only be a longer way to press a button. */}
      {ways.length === 1 ? (
        <button className="btn wide gap-top" onClick={() => setStarting('quest')}>
          New quest
        </button>
      ) : (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Start something</h2>
          </div>
          {ways.map(([kind, name, about]) => (
            <KindRow name={name} about={about} onPick={() => setStarting(kind)} key={kind} />
          ))}
        </section>
      )}

      {aside.length > 0 ? (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Set aside</h2>
          </div>
          {aside.map(questRow)}
        </section>
      ) : null}
      {finished.length > 0 ? (
        <details className="section">
          <summary className="section-title">Finished ({finished.length})</summary>
          {finished.map((q) => (
            <div className="book-row" key={q.id}>
              <button className="book-open" onClick={() => setOpenId(q.id)}>
                <span className="pick-name">{q.name}</span>
                <span className="section-note">{'groups' in q ? 'Quest' : 'Campaign'} · {formatDay(q.doneOn!, state.today)}</span>
              </button>
            </div>
          ))}
        </details>
      ) : null}

      {starting === 'quest' ? <NewQuest onClose={() => setStarting(null)} /> : null}
      {starting === 'challenge' ? <NewChallenge onClose={() => setStarting(null)} /> : null}
      {starting === 'campaign' ? (
        <NewCampaign
          onClose={() => setStarting(null)}
          onCreate={(id) => {
            setStarting(null)
            setOpenId(id)
          }}
        />
      ) : null}
      {campaign ? <CampaignSheet campaign={campaign} onClose={close} /> : null}
      {/* One finished today can still change, in case a task was forgotten. */}
      {quest && changeable(quest) ? <EditQuest quest={quest} onClose={close} /> : null}
      {quest?.doneOn && !changeable(quest) ? (
        <Sheet title={quest.name} subtitle={`Finished ${formatDay(quest.doneOn, state.today).replace('Yesterday', 'yesterday')}`} onClose={close}>
          <TaskList quest={quest} />
          <DeleteQuest quest={quest} onDelete={close} />
        </Sheet>
      ) : null}
    </>
  )
}

function EditQuest({ quest, onClose }: { quest: Quest; onClose: () => void }) {
  const { dispatch } = useGame()
  return (
    <QuestEditor
      title="Edit quest"
      start={quest}
      saveLabel="Save"
      onSave={(draft) => {
        dispatch({ type: 'saveQuest', quest: draft })
        onClose()
      }}
      onClose={onClose}
      beside={quest.doneOn ? undefined : {
        label: quest.aside ? 'Bring back' : 'Set aside',
        onPress: (draft) => {
          dispatch({ type: 'saveQuest', quest: draft })
          dispatch({ type: 'setAside', questId: quest.id, aside: !quest.aside })
          onClose()
        },
      }}
    >
      <DeleteQuest quest={quest} onDelete={onClose} />
    </QuestEditor>
  )
}

function DeleteQuest({ quest, onDelete }: { quest: Quest; onDelete: () => void }) {
  const { dispatch } = useGame()
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="danger-zone">
      {confirming ? (
        <>
          <button
            className="btn danger small"
            onClick={() => {
              dispatch({ type: 'deleteQuest', questId: quest.id })
              onDelete()
            }}
          >
            Delete, keeping its XP
          </button>
          <button className="btn ghost small" onClick={() => setConfirming(false)}>Keep it</button>
        </>
      ) : (
        <button className="btn ghost small" onClick={() => setConfirming(true)}>Delete quest</button>
      )}
    </div>
  )
}
