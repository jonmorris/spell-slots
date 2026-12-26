import { useState } from 'react'
import { questBoard, seasonOf } from '../game/board'
import type { ReadyCampaign } from '../game/campaign-kinds'
import { useGame } from '../store'
import { KindRow } from './LongerWork'
import { StartCampaign } from './ReadyCampaigns'

/** A few campaigns for the time of year. Taking one is up to the player, and nothing on it runs out. */
export function QuestBoard() {
  const { state, dispatch } = useGame()
  const [picked, setPicked] = useState<ReadyCampaign | null>(null)
  const { southern } = state.settings
  const close = () => setPicked(null)
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Quest board</h2>
      </div>
      <p className="section-note block" role="status">Campaigns for {seasonOf(state.today, southern)}. Take one if you like. You can start any of them all year.</p>
      {questBoard(state).map((c) => <KindRow name={c.name} about={c.about} onPick={() => setPicked(c)} key={c.id} />)}
      <button className="btn ghost small gap-top" onClick={() => dispatch({ type: 'setSouthern', value: !southern })}>
        It’s {seasonOf(state.today, !southern)} where I am
      </button>
      {picked ? <StartCampaign campaign={picked} onBack={close} onClose={close} /> : null}
    </section>
  )
}
