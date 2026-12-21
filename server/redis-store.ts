import type { Store } from './store.js'

/** The shared store could not be reached or refused a command; the API answers 503. Never carries the token. */
export class StoreError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StoreError'
  }
}

/**
 * Adds one to a counter and, when it has no expiry yet (its first count, or a
 * key left without one), gives it the window: one command, so a counter can
 * never be left to live forever between the two steps.
 */
export const INCREMENT_SCRIPT =
  "local n = redis.call('INCR', KEYS[1]) " +
  "if redis.call('PTTL', KEYS[1]) < 0 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end " +
  'return n'

export interface UpstashRedisStoreOptions {
  /** The database's REST URL (https). */
  url: string
  /** The database's REST token (read and write). */
  token: string
  /** Put before every key, so the database can be shared. */
  prefix?: string
  fetch?: typeof fetch
  timeoutMs?: number
}

type Command = Array<string | number>

/**
 * The BFF's state in Upstash Redis over its REST API: one HTTPS request per
 * command, so it runs in any serverless function without a connection pool.
 * Every entry expires on its own (PX); a one-time code is spent by DEL, which
 * only one caller can win.
 */
export class UpstashRedisStore implements Store {
  private readonly url: string
  private readonly token: string
  private readonly prefix: string
  private readonly fetch: typeof fetch
  private readonly timeoutMs: number

  constructor(options: UpstashRedisStoreOptions) {
    const url = new URL(options.url)
    if (url.protocol !== 'https:') throw new StoreError('The Redis REST URL must use https')
    if (!options.token) throw new StoreError('The Redis REST token is missing')
    this.url = url.href.replace(/\/$/, '')
    this.token = options.token
    this.prefix = options.prefix ?? 'ct-tracking:'
    this.fetch = options.fetch ?? ((input, init) => fetch(input, init))
    this.timeoutMs = options.timeoutMs ?? 5_000
  }

  private async command(command: Command): Promise<unknown> {
    let answer: unknown
    try {
      const response = await this.fetch(this.url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
        // Every argument as text, the way Redis takes them.
        body: JSON.stringify(command.map(String)),
        signal: AbortSignal.timeout(this.timeoutMs),
      })
      answer = await response.json().catch(() => null)
      if (!response.ok) throw new StoreError(`Redis answered HTTP ${response.status} to ${command[0]}`)
    } catch (error) {
      if (error instanceof StoreError) throw error
      throw new StoreError(`Redis could not be reached for ${command[0]}`)
    }
    if (typeof answer !== 'object' || answer === null || !('result' in answer)) {
      throw new StoreError(`Redis refused ${command[0]}`)
    }
    return answer.result
  }

  async get(key: string) {
    const result = await this.command(['GET', this.prefix + key])
    if (result !== null && typeof result !== 'string') throw new StoreError('Redis answered GET with a non-string')
    return result
  }

  async set(key: string, value: string, ttlMs: number) {
    const ttl = Math.ceil(ttlMs)
    // Already past its time: what is left of it is nothing, as in MemoryStore.
    if (!(ttl > 0)) {
      await this.command(['DEL', this.prefix + key])
      return
    }
    await this.command(['SET', this.prefix + key, value, 'PX', ttl])
  }

  async delete(key: string) {
    return (await this.command(['DEL', this.prefix + key])) === 1
  }

  async increment(key: string, ttlMs: number) {
    const count = await this.command(['EVAL', INCREMENT_SCRIPT, 1, this.prefix + key, Math.max(1, Math.ceil(ttlMs))])
    if (typeof count !== 'number') throw new StoreError('Redis answered the counter with a non-number')
    return count
  }
}

type Env = Partial<Record<string, string | undefined>>

/**
 * The REST URL and token, under the names Upstash gives them or those the
 * Vercel Marketplace integration sets (KV_REST_API_*); the first pair set wins.
 */
export function upstashCredentials(env: Env): { url: string; token: string } | null {
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    return { url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN }
  }
  if (env.KV_REST_API_URL && env.KV_REST_API_TOKEN) return { url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN }
  return null
}
