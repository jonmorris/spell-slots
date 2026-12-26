import type { SelectHTMLAttributes } from 'react'
import { ChevronDownIcon } from './icons'

/** A dropdown with our own arrow. The browser still opens the list, so phones show their usual picker. */
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="select">
      <select {...props} />
      <ChevronDownIcon />
    </div>
  )
}
