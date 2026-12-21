import { OTP_EMAIL_SENDER } from '../src/lib/otp-email.js'
import { createTrackingApi, type TrackingApi, type TrackingApiOptions } from './app.js'
import { HttpBridgeClient } from './bridge.js'
import { GmailMailer } from './mailer.js'
import { UpstashRedisStore, upstashCredentials } from './redis-store.js'
import type { Store } from './store.js'

/** Environment the deployed BFF reads. Secrets live only in the host's environment settings, never in the repository. */
export const REQUIRED_ENV = [
  'TRACKING_SECRET',
  'TRACKING_SITE_URL',
  'TRACKING_BRIDGE_URL',
  'TRACKING_BRIDGE_SECRET',
  'GMAIL_CLIENT_ID',
  'GMAIL_CLIENT_SECRET',
  'GMAIL_REFRESH_TOKEN',
] as const

type Env = Partial<Record<string, string | undefined>>

/**
 * The shared store: Upstash Redis over its REST API, from
 * UPSTASH_REDIS_REST_URL / _TOKEN or the KV_REST_API_URL / _TOKEN the Vercel
 * Marketplace sets. TRACKING_STORE_PREFIX (optional) goes before every key.
 * Without one the API answers every request with 503 rather than run on
 * per-instance memory.
 */
export function storeFromEnv(env: Env): Store | null {
  const credentials = upstashCredentials(env)
  if (!credentials) return null
  return new UpstashRedisStore({ ...credentials, ...(env.TRACKING_STORE_PREFIX ? { prefix: env.TRACKING_STORE_PREFIX } : {}) })
}

/** Answers every request with 503 UPSTREAM_UNAVAILABLE: the API is deployed but not configured. */
function unavailableApi(): TrackingApi {
  return {
    async handle() {
      return new Response(
        JSON.stringify({ error: { code: 'UPSTREAM_UNAVAILABLE', message: 'ระบบไม่พร้อมใช้งานชั่วคราว กรุณาลองใหม่อีกครั้ง', requestId: 'req_unconfigured' } }),
        { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' } },
      )
    },
  }
}

/**
 * Builds the API from the environment. With anything missing it fails closed
 * (503 for every request) and names the missing settings once in the log,
 * never their values.
 */
export function createTrackingApiFromEnv(env: Env, extras: Pick<TrackingApiOptions, 'background' | 'log'> = {}): TrackingApi {
  const missing: string[] = REQUIRED_ENV.filter((name) => !env[name])
  if (env.TRACKING_SECRET && env.TRACKING_SECRET.length < 32) missing.push('TRACKING_SECRET (32+ characters)')
  let store: Store | null = null
  try {
    store = storeFromEnv(env)
    if (!store) missing.push('UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN')
  } catch {
    missing.push('UPSTASH_REDIS_REST_URL (https)')
  }
  if (missing.length) {
    console.error(JSON.stringify({ event: 'tracking_api_not_configured', missing }))
    return unavailableApi()
  }
  const siteUrl = new URL(env.TRACKING_SITE_URL!).origin
  return createTrackingApi({
    store: store!,
    bridge: new HttpBridgeClient({ url: env.TRACKING_BRIDGE_URL!, secret: env.TRACKING_BRIDGE_SECRET! }),
    mailer: new GmailMailer({
      clientId: env.GMAIL_CLIENT_ID!,
      clientSecret: env.GMAIL_CLIENT_SECRET!,
      refreshToken: env.GMAIL_REFRESH_TOKEN!,
      from: env.GMAIL_FROM || OTP_EMAIL_SENDER,
    }),
    secret: env.TRACKING_SECRET!,
    siteUrl,
    logoUrl: `${siteUrl}/brand/conrad-time-logo-gold.png`,
    allowedOrigins: [siteUrl],
    ...extras,
  })
}
