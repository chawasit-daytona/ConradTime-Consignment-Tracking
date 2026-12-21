import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTrackingApiFromEnv, REQUIRED_ENV, storeFromEnv } from './config'
import { UpstashRedisStore } from './redis-store'

afterEach(() => vi.restoreAllMocks())

const fullEnv = () => {
  const env: Record<string, string> = Object.fromEntries(REQUIRED_ENV.map((name) => [name, `value-of-${name}`]))
  env.TRACKING_SITE_URL = 'https://track.example'
  env.TRACKING_SECRET = 'value-of-TRACKING_SECRET-long-enough-0123'
  return env
}
const jobRequest = () => new Request('https://track.example/api/tracking/job')

describe('the deployed API before it is configured', () => {
  it('answers every request with 503 and names only the missing settings', async () => {
    const errors: string[] = []
    vi.spyOn(console, 'error').mockImplementation((line: string) => errors.push(line))
    const api = createTrackingApiFromEnv(fullEnv())
    const response = await api.handle(jobRequest())
    expect(response.status).toBe(503)
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe('UPSTREAM_UNAVAILABLE')
    // Without the shared store even a full environment stays closed.
    expect(JSON.parse(errors[0]!)).toEqual({ event: 'tracking_api_not_configured', missing: ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'] })
    expect(errors.join('')).not.toContain('value-of-')
  })

  it('stays closed with a secret shorter than 32 characters, naming it without its value', async () => {
    const errors: string[] = []
    vi.spyOn(console, 'error').mockImplementation((line: string) => errors.push(line))
    const env = { ...fullEnv(), TRACKING_SECRET: 'value-of-short', UPSTASH_REDIS_REST_URL: 'https://db.upstash.example', UPSTASH_REDIS_REST_TOKEN: 'token' }
    expect((await createTrackingApiFromEnv(env).handle(jobRequest())).status).toBe(503)
    expect(JSON.parse(errors[0]!).missing).toEqual(['TRACKING_SECRET (32+ characters)'])
    expect(errors.join('')).not.toContain('value-of-')
  })

  it('stays closed when the store URL is not https, naming it without its value', async () => {
    const errors: string[] = []
    vi.spyOn(console, 'error').mockImplementation((line: string) => errors.push(line))
    const env = { ...fullEnv(), UPSTASH_REDIS_REST_URL: 'http://plain.example', UPSTASH_REDIS_REST_TOKEN: 'value-of-token' }
    expect((await createTrackingApiFromEnv(env).handle(jobRequest())).status).toBe(503)
    expect(JSON.parse(errors[0]!).missing).toEqual(['UPSTASH_REDIS_REST_URL (https)'])
    expect(errors.join('')).not.toContain('value-of-')
  })
})

describe('the deployed API once configured', () => {
  it('opens with the Upstash settings: a request without a session is asked to sign in', async () => {
    const errors: string[] = []
    vi.spyOn(console, 'error').mockImplementation((line: string) => errors.push(line))
    const env = { ...fullEnv(), UPSTASH_REDIS_REST_URL: 'https://db.upstash.example', UPSTASH_REDIS_REST_TOKEN: 'token' }
    const response = await createTrackingApiFromEnv(env).handle(jobRequest())
    expect(response.status).toBe(401)
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe('SESSION_EXPIRED')
    expect(errors).toEqual([])
  })

  it('takes the store from the Vercel Marketplace names too', () => {
    expect(storeFromEnv({ KV_REST_API_URL: 'https://db.upstash.example', KV_REST_API_TOKEN: 'token' })).toBeInstanceOf(UpstashRedisStore)
    expect(storeFromEnv({})).toBeNull()
  })
})
