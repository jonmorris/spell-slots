// Only the parts of Cloudflare's own types that worker/ uses.
interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
  TOTALS: {
    idFromName(name: string): unknown
    get(id: unknown): {
      add(day: string, visit: { page: string; source: string }): Promise<void>
      since(day: string): Promise<{ day: string; page: string; source: string; n: number }[]>
    }
  }
  /** A secret set on Cloudflare. Without it, the numbers page is off. */
  NUMBERS_PASSWORD?: string
}
interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void
}
interface SqlRows {
  toArray(): Record<string, unknown>[]
  one(): Record<string, unknown>
}
interface DurableObjectState {
  storage: { sql: { exec(query: string, ...values: unknown[]): SqlRows } }
}
declare module 'cloudflare:workers' {
  export class DurableObject<E> {
    constructor(ctx: DurableObjectState, env: E)
    protected ctx: DurableObjectState
    protected env: E
  }
}
