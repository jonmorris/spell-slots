import { CheckIcon } from '../ui/icons'

export const SHIELD = 'M17 1.5 31 6.2v10.6c0 8-5.8 13-14 15.7C8.8 29.8 3 24.8 3 16.8V6.2z'

/** A slot: charged once a spell is prepared in it, blazing once it is cast. A ward's is a shield. */
export function Orb({ state, ward }: { state: 'ready' | 'spent'; ward?: boolean }) {
  return (
    <span className={`${ward ? 'shield' : 'orb'} is-${state}`} aria-hidden="true">
      {ward ? <svg className="shield-shape" viewBox="0 0 34 34"><path d={SHIELD} /></svg> : null}
      {state === 'spent' ? <CheckIcon className="orb-check" /> : null}
    </span>
  )
}
