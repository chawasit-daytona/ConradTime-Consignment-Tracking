import { describe, expect, it } from 'vitest'
import { INCREMENT_SCRIPT, StoreError, UpstashRedisStore, upstashCredentials } from './redis-store'
import { MemoryStore, type Store } from './store'

const URL_ = 'https://example-db.upstash.io'
const TOKEN = 'test-token-not-a-secret'

/**
 * A stand-in for the Upstash REST API with its own clock: GET, SET … PX, DEL
 * and the counter script, answering as Upstash does ({ result } or { error }).
 */
function fakeUpstash(clock: { now: number }) {
  const data = new Map<string, { value: string; expiresAt: number | null }>()
  const requests: Array<{ url: string; auth: string | null; command: Array<string | number> }> = []
  const live = (key: string) => {
    const entry = data.get(key)
    if (entry && entry.expiresAt !== null && entry.expiresAt <= clock.now) {
      data.delete(key)
      return undefined
    }
    return entry
  }
  const run = (command: Array<string | number>): unknown => {
    const [name, key, ...rest] = command as [string, string, ...Array<string | number>]
    switch (name) {
      case 'GET':
        return live(key)?.value ?? null
      case 'SET': {
        if (rest[1] !== 'PX' || !(Number(rest[2]) > 0)) throw new Error('ERR invalid expire time in set')
        data.set(key, { value: String(rest[0]), expiresAt: clock.now + Number(rest[2]) })
        return 'OK'
      }
      case 'DEL':
        return live(key) !== undefined && data.delete(key) ? 1 : 0
      case 'EVAL': {
        // EVAL script numkeys key ttl
        const [script, numKeys, counterKey, ttl] = command.slice(1) as [string, string, string, string]
        if (script !== INCREMENT_SCRIPT || numKeys !== '1') throw new Error('ERR unknown script')
        const entry = live(counterKey)
        const count = (entry ? Number(entry.value) : 0) + 1
        data.set(counterKey, { value: String(count), expiresAt: entry?.expiresAt ?? clock.now + Number(ttl) })
        return count
      }
      default:
        throw new Error(`ERR unknown command '${name}'`)
    }
  }
  const fetchImpl: typeof fetch = async (input, init) => {
    const command = JSON.parse(String(init?.body)) as Array<string | number>
    if (command.some((arg) => typeof arg !== 'string')) return Response.json({ error: 'ERR arguments must be strings' }, { status: 400 })
    requests.push({ url: String(input), auth: new Headers(init?.headers).get('Authorization'), command })
    try {
      return Response.json({ result: run(command) })
    } catch (error) {
      return Response.json({ error: (error as Error).message }, { status: 400 })
    }
  }
  return { fetch: fetchImpl, requests, data }
}

/** What every Store must do, as the API relies on it. */
function storeContract(name: string, make: (clock: { now: number }) => Store) {
  describe(`${name}: the Store contract`, () => {
    it('keeps a value until its time is up', async () => {
      const clock = { now: 1_000 }
      const store = make(clock)
      expect(await store.get('a')).toBeNull()
      await store.set('a', '{"x":1}', 500)
      expect(await store.get('a')).toBe('{"x":1}')
      clock.now += 499
      expect(await store.get('a')).toBe('{"x":1}')
      clock.now += 1
      expect(await store.get('a')).toBeNull()
    })

    it('sets again with the new value and the new time', async () => {
      const clock = { now: 0 }
      const store = make(clock)
      await store.set('a', 'one', 100)
      await store.set('a', 'two', 1_000)
      clock.now = 500
      expect(await store.get('a')).toBe('two')
    })

    it('treats a time already past as gone', async () => {
      const clock = { now: 0 }
      const store = make(clock)
      await store.set('a', 'one', 1_000)
      await store.set('a', 'two', 0)
      expect(await store.get('a')).toBeNull()
      await store.set('b', 'one', -5)
      expect(await store.get('b')).toBeNull()
    })

    it('deletes once: only the first caller is told it removed the key', async () => {
      const clock = { now: 0 }
      const store = make(clock)
      await store.set('otp', 'pending', 1_000)
      expect(await store.delete('otp')).toBe(true)
      expect(await store.delete('otp')).toBe(false)
      expect(await store.delete('never-set')).toBe(false)
      await store.set('late', 'x', 10)
      clock.now = 10
      expect(await store.delete('late')).toBe(false)
    })

    it('counts within a window that starts at the first count', async () => {
      const clock = { now: 0 }
      const store = make(clock)
      expect(await store.increment('rate', 1_000)).toBe(1)
      clock.now = 600
      expect(await store.increment('rate', 1_000)).toBe(2)
      expect(await store.get('rate')).toBe('2')
      clock.now = 1_000
      expect(await store.increment('rate', 1_000)).toBe(1)
    })
  })
}

storeContract('MemoryStore', (clock) => new MemoryStore(() => clock.now))
storeContract('UpstashRedisStore', (clock) => new UpstashRedisStore({ url: URL_, token: TOKEN, fetch: fakeUpstash(clock).fetch }))

describe('UpstashRedisStore', () => {
  it('sends each command with the token and puts the prefix before every key', async () => {
    const upstash = fakeUpstash({ now: 0 })
    const store = new UpstashRedisStore({ url: `${URL_}/`, token: TOKEN, fetch: upstash.fetch })
    await store.set('otp:CT-ABCD-EFGH', 'v', 600_000.4)
    await store.increment('rate:ip', 3_600_000)
    expect(upstash.requests.map((request) => request.url)).toEqual([URL_, URL_])
    expect(upstash.requests.every((request) => request.auth === `Bearer ${TOKEN}`)).toBe(true)
    expect(upstash.requests[0]!.command).toEqual(['SET', 'ct-tracking:otp:CT-ABCD-EFGH', 'v', 'PX', '600001'])
    expect(upstash.requests[1]!.command).toEqual(['EVAL', INCREMENT_SCRIPT, '1', 'ct-tracking:rate:ip', '3600000'])
    expect([...upstash.data.keys()]).toEqual(['ct-tracking:otp:CT-ABCD-EFGH', 'ct-tracking:rate:ip'])
  })

  it('takes another prefix, so one database can serve more than one site', async () => {
    const upstash = fakeUpstash({ now: 0 })
    const store = new UpstashRedisStore({ url: URL_, token: TOKEN, prefix: 'preview:', fetch: upstash.fetch })
    await store.set('a', 'v', 10)
    expect([...upstash.data.keys()]).toEqual(['preview:a'])
  })

  it('needs an https URL and a token', () => {
    expect(() => new UpstashRedisStore({ url: 'http://example-db.upstash.io', token: TOKEN })).toThrow(StoreError)
    expect(() => new UpstashRedisStore({ url: URL_, token: '' })).toThrow(StoreError)
  })

  it('fails with StoreError, never the token, when Redis refuses or cannot be reached', async () => {
    const refusing: typeof fetch = async () => Response.json({ error: 'WRONGPASS invalid password' }, { status: 401 })
    const down: typeof fetch = async () => { throw new TypeError('fetch failed') }
    const odd: typeof fetch = async () => new Response('<html>', { status: 200 })
    for (const fetchImpl of [refusing, down, odd]) {
      const store = new UpstashRedisStore({ url: URL_, token: TOKEN, fetch: fetchImpl })
      const error = await store.get('a').catch((caught: unknown) => caught)
      expect(error).toBeInstanceOf(StoreError)
      expect(String((error as Error).message)).not.toContain(TOKEN)
    }
  })
})

describe('upstashCredentials', () => {
  it('reads the names Upstash gives, then those the Vercel Marketplace sets', () => {
    expect(upstashCredentials({})).toBeNull()
    expect(upstashCredentials({ UPSTASH_REDIS_REST_URL: URL_ })).toBeNull()
    expect(upstashCredentials({ KV_REST_API_URL: URL_, KV_REST_API_TOKEN: 'kv' })).toEqual({ url: URL_, token: 'kv' })
    expect(upstashCredentials({ UPSTASH_REDIS_REST_URL: URL_, UPSTASH_REDIS_REST_TOKEN: 'up', KV_REST_API_URL: 'https://other', KV_REST_API_TOKEN: 'kv' }))
      .toEqual({ url: URL_, token: 'up' })
  })
})

// Against a real database only when asked: TRACKING_TEST_UPSTASH_URL and
// TRACKING_TEST_UPSTASH_TOKEN set (a test database, never production's). Keys
// carry a prefix of their own and expire within seconds.
const live = upstashCredentials({
  UPSTASH_REDIS_REST_URL: process.env.TRACKING_TEST_UPSTASH_URL,
  UPSTASH_REDIS_REST_TOKEN: process.env.TRACKING_TEST_UPSTASH_TOKEN,
})
describe.skipIf(!live)('UpstashRedisStore against a real database', () => {
  it('stores, spends once and counts', async () => {
    const store = new UpstashRedisStore({ ...live!, prefix: `ct-tracking-test:${crypto.randomUUID()}:` })
    await store.set('a', 'value', 5_000)
    expect(await store.get('a')).toBe('value')
    expect(await store.delete('a')).toBe(true)
    expect(await store.delete('a')).toBe(false)
    expect(await store.increment('n', 5_000)).toBe(1)
    expect(await store.increment('n', 5_000)).toBe(2)
  })
})
