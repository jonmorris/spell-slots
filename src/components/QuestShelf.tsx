import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { isMonth, nextDay, openRuns, planOf, runDates } from '../game/campaigns'
import { challengeById } from '../game/challenges'
import { formatDay } from '../game/date'
import { challengeName } from '../game/longterm'
import { isIntro, openQuests, tasksOf } from '../game/quests'
import type { Campaign, Quest } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { CampaignLine } from './CampaignMap'
import { CampaignSheet, NewCampaign } from './Campaigns'
import { challengesOffered, NewChallenge } from './Challenges'
import { KindRow, UnderWayRow } from './LongerWork'
import { NewQuest } from './NewQuest'
import { QuestBoard } from './QuestBoard'
import { QuestEditor } from './QuestEditor'
import { ChooseCampaign, RunSheet, standing } from './ReadyCampaigns'
import { DeleteQuest, introNote, tally, TaskList } from './Quests'

export type Kind = 'quest' | 'ready' | 'campaign' | 'challenge'

/** Where anything longer than a day is started, changed and kept. It is only ever done on Focus. */
export function QuestShelf({ start = null }: { start?: Kind | null }) {
  const { state, dispatch } = useGame()
  const [starting, setStarting] = useState<Kind | null>(start)
  const [openId, setOpenId] = useState<string | null>(null)
  const quests = openQuests(state)
  // Turning an ability off hides what it made, and keeps it.
  const challenges = abilityOn(state, 'interest') || abilityOn(state, 'challenges') ? state.challenges.filter((r) => !r.doneOn) : []
  const shownCampaigns = abilityOn(state, 'campaigns') ? state.campaigns : []
  const campaigns = shownCampaigns.filter((c) => !c.doneOn)
  const runs = openRuns(state)
  const aside = state.quests.filter((q) => q.aside && !q.doneOn)
  // A month nothing was done in just ends, so it isn't listed.
  const finished = [...state.quests, ...state.runs.filter((r) => runDates(state, r).length > 0), ...shownCampaigns].filter((q) => q.doneOn).sort((a, b) => b.doneOn!.localeCompare(a.doneOn!))
  const quest = state.quests.find((q) => q.id === openId)
  const campaign = state.campaigns.find((c) => c.id === openId)
  const run = state.runs.find((r) => r.id === openId && !r.leftOn)

  const close = () => setOpenId(null)
  const changeable = (q: Quest) => !q.doneOn || q.doneOn === state.today

  const row = (id: string, name: string, note: string, label = 'Edit') => (
    <UnderWayRow name={name} note={note} key={id}>
      <button className="btn small" aria-label={`${label} ${name}`} onClick={() => setOpenId(id)}>
        {label}
      </button>
    </UnderWayRow>
  )
  const questRow = (q: Quest) => row(q.id, q.name, `Quest · ${tally(tasksOf(q))}`, isIntro(q) ? 'Open' : 'Edit')
  const campaignRow = (c: Campaign) =>
    row(c.id, c.name, `Campaign · ${c.milestones.length === 0 ? 'No milestones yet' : `${c.milestones.filter((m) => m.doneOn).length} of ${c.milestones.length} milestones`}`)

  const ways: [Kind, string, string][] = [
    ['quest', 'Quest', 'A to-do list for one big thing, like planning a trip'],
    ['ready', 'Campaign', 'A ready-made plan to follow a day at a time. It uses your slots.'],
  ]
  if (abilityOn(state, 'campaigns')) ways.push(['campaign', 'Your own campaign', 'A big project, split into milestones'])
  if (challengesOffered(state).length > 0) ways.push(['challenge', 'Challenge', 'Aim for a number of casts, at your own pace'])

  return (
    <>
      <p className="day-sub">Plan the bigger things here, then do them on Focus.</p>
      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Under way</h2>
        </div>
        {quests.length + runs.length + campaigns.length + challenges.length === 0 ? <p className="empty-note">The road is clear. When something comes up, start it below.</p> : null}
        {quests.map(questRow)}
        {runs.map((r) => (
          <UnderWayRow name={r.name} note={`Campaign · ${standing(state, r)}`} line={isMonth(r) ? undefined : <CampaignLine length={planOf(state, r).length} next={nextDay(state, r)?.day ?? planOf(state, r).length} />} key={r.id}>
            <button className="btn small" aria-label={`Open ${r.name}`} onClick={() => setOpenId(r.id)}>
              Open
            </button>
          </UnderWayRow>
        ))}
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

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Start something</h2>
        </div>
        {ways.map(([kind, name, about]) => (
          <KindRow name={name} about={about} onPick={() => setStarting(kind)} key={kind} />
        ))}
      </section>

      <QuestBoard />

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
      {starting === 'ready' ? <ChooseCampaign onClose={() => setStarting(null)} /> : null}
      {run ? <RunSheet run={run} onClose={close} /> : null}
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
      {quest && isIntro(quest) && !quest.doneOn ? <ManageIntro quest={quest} onClose={close} /> : null}
      {quest && changeable(quest) && !isIntro(quest) ? <EditQuest quest={quest} onClose={close} /> : null}
      {quest?.doneOn && (isIntro(quest) || !changeable(quest)) ? (
        <Sheet title={quest.name} subtitle={`Finished ${formatDay(quest.doneOn, state.today).replace('Today', 'today').replace('Yesterday', 'yesterday')}`} onClose={close}>
          <TaskList quest={quest} />
          <DeleteQuest quest={quest} onDelete={close} />
        </Sheet>
      ) : null}
    </>
  )
}

/** The intro has nothing to edit, so it can only be set aside or deleted. */
function ManageIntro({ quest, onClose }: { quest: Quest; onClose: () => void }) {
  const { dispatch } = useGame()
  return (
    <Sheet
      title={quest.name}
      subtitle={`${tally(tasksOf(quest))}. ${introNote(quest)}`}
      onClose={onClose}
      footer={
        <button className="btn wide gap-top" onClick={() => { dispatch({ type: 'setAside', questId: quest.id, aside: !quest.aside }); onClose() }}>
          {quest.aside ? 'Bring back' : 'Set aside'}
        </button>
      }
    >
      <TaskList quest={quest} />
      <DeleteQuest quest={quest} onDelete={onClose} />
    </Sheet>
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
