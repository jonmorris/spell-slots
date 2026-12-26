import { milestoneReached, milestoneText } from '../game/milestones'
import { useGame } from '../store'
import { CloseIcon, StarIcon } from '../ui/icons'

/** Says a round number was passed. It asks nothing, and stays until it is closed. XpGain reads it out. */
export function MilestoneNote() {
  const { state, dispatch } = useGame()
  const reached = milestoneReached(state)
  if (!reached) return null
  const { title, line } = milestoneText(reached)
  return (
    <div className="card milestone" role="group" aria-label="Milestone" key={`${reached.kind}${reached.at}`}>
      <StarIcon className="milestone-star" />
      <div className="milestone-text">
        <h2 className="card-title">{title}</h2>
        <p className="section-note">{line}</p>
      </div>
      <button className="milestone-close" aria-label="Close milestone" onClick={() => dispatch({ type: 'closeMilestone', milestone: reached })}>
        <CloseIcon />
      </button>
    </div>
  )
}
