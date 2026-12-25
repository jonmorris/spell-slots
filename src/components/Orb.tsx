import { CheckIcon } from '../ui/icons'

/** A slot: charged once a spell is prepared in it, blazing once it is cast. */
export function Orb({ state }: { state: 'ready' | 'spent' }) {
  return (
    <span className={`orb is-${state}`} aria-hidden="true">
      {state === 'spent' ? <CheckIcon className="orb-check" /> : null}
    </span>
  )
}
