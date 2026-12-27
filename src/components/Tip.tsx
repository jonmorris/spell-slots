import { TIPS, type TipId } from '../game/messages'
import { useGame } from '../store'
import { CloseIcon } from '../ui/icons'

/** A tip where it is useful. It asks nothing, and a closed one is kept in Messages. */
export function Tip({ id, onGo }: { id: TipId; onGo: () => void }) {
  const { dispatch } = useGame()
  const { title, text, button } = TIPS[id]
  const close = () => dispatch({ type: 'closeMessage', id })
  return (
    <div className="tip" role="group" aria-label={title}>
      <h3>{title}</h3>
      <p>{text}</p>
      <div className="card-actions">
        <button className="btn small" onClick={() => { close(); onGo() }}>{button}</button>
      </div>
      <button className="tip-close" aria-label="Close tip" onClick={close}><CloseIcon /></button>
    </div>
  )
}
