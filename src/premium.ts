/**
 * Whether paid content is unlocked. Nothing is on sale yet, so this is only true
 * in development or with `?preview=premium`. It gets replaced by a server-side
 * entitlement when payments exist; until then it protects nothing.
 */
export function hasPremium(): boolean {
  return (
    import.meta.env.DEV ||
    new URLSearchParams(window.location.search).get('preview') === 'premium'
  )
}
