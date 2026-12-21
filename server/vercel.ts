import type { TrackingApi } from './app.js'
import { createTrackingApiFromEnv } from './config.js'

let api: TrackingApi | undefined

type RequestContext = { waitUntil?: (task: Promise<unknown>) => void }
const REQUEST_CONTEXT = Symbol.for('@vercel/request-context')

/** The request context Vercel's runtime keeps on globalThis (what `@vercel/functions` reads, without its packages). */
function requestContext(): RequestContext | undefined {
  const holder = (globalThis as Record<symbol, { get?: () => RequestContext } | undefined>)[REQUEST_CONTEXT]
  return holder?.get?.()
}

/** Keeps the function running for the email after the answer has gone out (Vercel's waitUntil). */
function waitUntil(task: Promise<unknown>) {
  requestContext()?.waitUntil?.(task)
}

/**
 * Entry for the Vercel Functions in `api/`: one API per instance, built from
 * the environment on first use. Where Vercel offers waitUntil the email goes
 * out after the answer; anywhere else the API waits for the send, as before.
 */
export function handle(request: Request) {
  api ??= createTrackingApiFromEnv(process.env, requestContext()?.waitUntil ? { background: waitUntil } : {})
  return api.handle(request)
}
