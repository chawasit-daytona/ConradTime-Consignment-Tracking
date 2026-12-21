import { CONRAD_TIME_URL } from '../src/lib/links.js'
import { renderOtpEmail } from '../src/lib/otp-email.js'
import { BridgeError, type BridgeClient, type JobAccess } from './bridge.js'
import { CODE_ALPHABET, hmacHex, randomCode, randomToken, timingSafeEqual } from './crypto.js'
import { MailerError, type Mailer } from './mailer.js'
import type { Store } from './store.js'

export interface TrackingApiOptions {
  store: Store
  bridge: BridgeClient
  mailer: Mailer
  /** 32+ character secret that keys the stored hashes of one-time codes and session tokens. */
  secret: string
  /** The site the email's button opens with the code filled in; null shows the button without a link. */
  siteUrl: string | null
  /** Absolute https URL of the gold logo in the email. */
  logoUrl: string
  /** Origins allowed to change state besides the request's own, such as the custom domain. */
  allowedOrigins?: string[]
  /** Off only for the local dev server on plain http. */
  secureCookies?: boolean
  /**
   * Runs the email send after the answer goes out, so asking for a code takes
   * as long whether or not the job exists. On Vercel pass `waitUntil`; the
   * default waits for the send.
   */
  background?: (task: Promise<unknown>) => void
  now?: () => number
  /** Operational events, never with a code, token or email. */
  log?: (event: string, detail?: Record<string, unknown>) => void
}

export type ApiErrorCode =
  | 'INVALID_REQUEST'
  | 'AUTH_FAILED'
  | 'SESSION_EXPIRED'
  | 'OTP_REQUIRED'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'UPSTREAM_UNAVAILABLE'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
/** One-time codes: good for 10 minutes and one sign-in; asked again within a minute, the code already sent stands. */
const CODE_TTL = 10 * MINUTE
const RESEND_AFTER = MINUTE
/** Five wrong tries spend a code. */
const MAX_ATTEMPTS = 5
/** Sessions last 15 minutes from sign-in; switching jobs does not extend them. */
const SESSION_TTL = 15 * MINUTE
const LIMITS = {
  sendsPerCode: { max: 5, window: HOUR },
  sendsPerIp: { max: 20, window: HOUR },
  sendsGlobal: { max: 1000, window: HOUR },
  failuresPerIp: { max: 20, window: 15 * MINUTE },
  failuresGlobal: { max: 500, window: 15 * MINUTE },
  switchFailuresPerSession: { max: 20, window: SESSION_TTL },
}
type Limit = (typeof LIMITS)[keyof typeof LIMITS]

const COOKIE = 'tracking_session'
const COOKIE_PATH = '/api/tracking'
const TRACKING_FORMAT = new RegExp(`^CT-[${CODE_ALPHABET}]{4}-[${CODE_ALPHABET}]{4}$`)
const OTP_FORMAT = /^[A-Z0-9]{6}$/
const ATTACHMENT_FORMAT = /^[A-Za-z0-9_-]{1,64}$/
/** File types the site serves; anything else is treated as not found. */
const FILE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
const MAX_BODY = 2048

const MESSAGES: Record<ApiErrorCode, string> = {
  INVALID_REQUEST: 'คำขอไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง',
  AUTH_FAILED: 'รหัส OTP ไม่ถูกต้องหรือหมดอายุ กรุณาตรวจรหัส หรือขอรหัสใหม่',
  SESSION_EXPIRED: 'กรุณายืนยันเลข Tracking และรหัส OTP อีกครั้ง',
  OTP_REQUIRED: 'เลขนี้ไม่ได้อยู่ในอีเมลเดียวกับงานที่เปิดอยู่ กรุณายืนยันด้วยรหัส OTP ที่ส่งไปยังอีเมลเจ้าของเลขนี้',
  NOT_FOUND: 'ไม่พบข้อมูลที่เปิดดูได้',
  RATE_LIMITED: 'ลองบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่',
  UPSTREAM_UNAVAILABLE: 'ระบบไม่พร้อมใช้งานชั่วคราว กรุณาลองใหม่อีกครั้ง',
}
const STATUS: Record<ApiErrorCode, number> = {
  INVALID_REQUEST: 400,
  AUTH_FAILED: 401,
  SESSION_EXPIRED: 401,
  OTP_REQUIRED: 403,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  UPSTREAM_UNAVAILABLE: 503,
}

/** Personal data and sessions: never cached, never sniffed. */
const BASE_HEADERS = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }

class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly headers: Record<string, string>

  constructor(code: ApiErrorCode, headers: Record<string, string> = {}) {
    super(code)
    this.code = code
    this.headers = headers
  }
}

type PendingCode = { hash: string; sentAt: number; expiresAt: number; attempts: number }
type Session = { email: string; trackingCode: string; accessVersion: string; expiresAt: number }

const normalize = (value: unknown) => (typeof value === 'string' ? value.trim().toUpperCase() : '')
const sameEmail = (a: string | null, b: string) => a !== null && a.trim().toLowerCase() === b

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...BASE_HEADERS, 'Content-Type': 'application/json; charset=utf-8', ...headers },
  })
}

function cookieFrom(request: Request) {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [name, ...value] = part.trim().split('=')
    if (name === COOKIE) return value.join('=') || null
  }
  return null
}

/** The client's address as Vercel's proxy passes it on; null outside it. */
function clientIp(request: Request) {
  return request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
}

/** Rough place of the request from Vercel's geolocation headers, such as "Bangkok, TH". */
function clientLocation(request: Request) {
  const country = request.headers.get('x-vercel-ip-country')
  const city = request.headers.get('x-vercel-ip-city')
  let place: string | null = null
  try {
    place = city ? decodeURIComponent(city) : null
  } catch {
    place = null
  }
  return place && country ? `${place}, ${country}` : place ?? country
}

/** "Chrome บน macOS" from the user agent, with only what is recognised. */
export function describeDevice(userAgent: string | null) {
  if (!userAgent) return null
  const browser = [
    [/Edg\//, 'Edge'],
    [/SamsungBrowser\//, 'Samsung Internet'],
    [/Firefox\/|FxiOS\//, 'Firefox'],
    [/Chrome\/|CriOS\//, 'Chrome'],
    [/Safari\//, 'Safari'],
  ].find(([pattern]) => (pattern as RegExp).test(userAgent))?.[1] as string | undefined
  const system = [
    [/iPhone|iPad|iPod/, 'iOS'],
    [/Android/, 'Android'],
    [/Mac OS X|Macintosh/, 'macOS'],
    [/Windows/, 'Windows'],
    [/Linux/, 'Linux'],
  ].find(([pattern]) => (pattern as RegExp).test(userAgent))?.[1] as string | undefined
  if (browser && system) return `${browser} บน ${system}`
  return browser ?? system ?? null
}

/**
 * The BFF of the tracking site (docs/api-contract.md), independent of where it
 * runs: it takes a web Request and returns a Response. The browser holds only
 * an HttpOnly session cookie; the BFF holds the bridge secret, checks the
 * owner's email and access version with the ERP on every request, and never
 * stores a one-time code or session token, only their keyed hashes.
 */
export function createTrackingApi(options: TrackingApiOptions) {
  const { store, bridge, mailer, secret } = options
  const now = options.now ?? Date.now
  const log = options.log ?? ((event, detail) => console.warn(JSON.stringify({ event, ...detail })))
  const background = options.background ?? null
  const secure = options.secureCookies ?? true
  if (secret.length < 32) throw new Error('The tracking API secret must be at least 32 characters')

  const codeKey = (trackingCode: string) => `otp:${trackingCode}`
  const codeHash = (trackingCode: string, code: string) => hmacHex(secret, `otp:${trackingCode}:${code}`)
  const sessionKey = async (token: string) => `session:${await hmacHex(secret, `session:${token}`)}`

  const sessionCookie = (token: string, maxAgeMs: number) =>
    `${COOKIE}=${token}; Path=${COOKIE_PATH}; HttpOnly; SameSite=Strict; Max-Age=${Math.max(0, Math.floor(maxAgeMs / 1000))}${secure ? '; Secure' : ''}`
  const clearedCookie = () => sessionCookie('', 0)

  /** Limits count in fixed windows; the key names the window, so a counter expires with it. */
  const windowOf = (name: string, subject: string, limit: Limit) => {
    const start = Math.floor(now() / limit.window) * limit.window
    return { key: `rl:${name}:${subject}:${start}`, retryAfter: String(Math.ceil((start + limit.window - now()) / 1000)) }
  }

  /** Counts one more and refuses past the limit, saying when to try again. */
  async function spend(name: string, subject: string, limit: Limit) {
    const { key, retryAfter } = windowOf(name, subject, limit)
    if ((await store.increment(key, limit.window)) > limit.max) throw new ApiError('RATE_LIMITED', { 'Retry-After': retryAfter })
  }

  /** Refuses when the limit is already used up, without counting. */
  async function check(name: string, subject: string, limit: Limit) {
    const { key, retryAfter } = windowOf(name, subject, limit)
    if (Number((await store.get(key)) ?? 0) >= limit.max) throw new ApiError('RATE_LIMITED', { 'Retry-After': retryAfter })
  }

  /** Counts a failure without refusing this request; `check` refuses the next ones. */
  async function record(name: string, subject: string, limit: Limit) {
    await store.increment(windowOf(name, subject, limit).key, limit.window)
  }

  /** State-changing requests must come from the site itself, as JSON. */
  function requireSameOrigin(request: Request) {
    const origin = request.headers.get('origin')
    const own = new URL(request.url).origin
    if (!origin || (origin !== own && !(options.allowedOrigins ?? []).includes(origin))) throw new ApiError('INVALID_REQUEST')
    const site = request.headers.get('sec-fetch-site')
    if (site && site !== 'same-origin') throw new ApiError('INVALID_REQUEST')
  }

  async function readJson(request: Request): Promise<Record<string, unknown>> {
    if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) throw new ApiError('INVALID_REQUEST')
    const text = await request.text()
    if (text.length > MAX_BODY) throw new ApiError('INVALID_REQUEST')
    try {
      const body: unknown = JSON.parse(text)
      if (typeof body === 'object' && body !== null && !Array.isArray(body)) return body as Record<string, unknown>
    } catch {
      // Falls through to the same answer as any other malformed body.
    }
    throw new ApiError('INVALID_REQUEST')
  }

  /** Bridge NOT_FOUND becomes `notFound`; anything else from the bridge means the ERP cannot answer now. */
  async function fromBridge<T>(call: () => Promise<T>, notFound: ApiErrorCode | null): Promise<T | null> {
    try {
      return await call()
    } catch (error) {
      if (error instanceof BridgeError && error.code === 'NOT_FOUND') {
        if (notFound) throw new ApiError(notFound)
        return null
      }
      log('bridge_unavailable', { code: error instanceof BridgeError ? error.code : 'ERROR' })
      throw new ApiError('UPSTREAM_UNAVAILABLE')
    }
  }

  async function loadSession(request: Request) {
    const token = cookieFrom(request)
    if (!token) throw new ApiError('SESSION_EXPIRED')
    const key = await sessionKey(token)
    const raw = await store.get(key)
    const session = raw ? (JSON.parse(raw) as Session) : null
    if (!session || session.expiresAt <= now()) throw new ApiError('SESSION_EXPIRED')
    return { key, session }
  }

  /** The job's owner email and access version must still be the ones the session was opened with; otherwise the session ends. */
  async function requireAccess(key: string, session: Session, access: JobAccess) {
    if (sameEmail(access.ownerEmail, session.email) && access.accessVersion === session.accessVersion) return
    await store.delete(key)
    throw new ApiError('SESSION_EXPIRED')
  }

  async function requestCode(request: Request) {
    requireSameOrigin(request)
    const trackingCode = normalize((await readJson(request)).trackingCode)
    if (!TRACKING_FORMAT.test(trackingCode)) throw new ApiError('INVALID_REQUEST')
    const describe = (pending: PendingCode) => json(202, {
      data: { expiresAt: new Date(pending.expiresAt).toISOString(), resendAfter: new Date(pending.sentAt + RESEND_AFTER).toISOString() },
    })

    // Asked again within the minute: the code already sent stands and nothing new is sent, whether or not the job exists.
    const latestRaw = await store.get(codeKey(trackingCode))
    const latest = latestRaw ? (JSON.parse(latestRaw) as PendingCode) : null
    if (latest && now() - latest.sentAt < RESEND_AFTER) return describe(latest)

    const ip = clientIp(request)
    await spend('sends-code', trackingCode, LIMITS.sendsPerCode)
    if (ip) await spend('sends-ip', ip, LIMITS.sendsPerIp)
    await spend('sends', 'all', LIMITS.sendsGlobal)

    const access = await fromBridge(() => bridge.access(trackingCode), null)
    // A code is made and kept for every well-formed tracking code, so the answer never tells whether the job exists.
    const code = randomCode()
    const sentAt = now()
    const pending: PendingCode = { hash: await codeHash(trackingCode, code), sentAt, expiresAt: sentAt + CODE_TTL, attempts: 0 }
    await store.set(codeKey(trackingCode), JSON.stringify(pending), CODE_TTL)

    if (access?.ownerEmail) {
      const email = renderOtpEmail({
        code,
        trackingCode,
        requestedAt: new Date(sentAt).toISOString(),
        location: clientLocation(request),
        ip,
        device: describeDevice(request.headers.get('user-agent')),
        expiresInMinutes: CODE_TTL / MINUTE,
        logoUrl: options.logoUrl,
        contactUrl: CONRAD_TIME_URL,
        siteUrl: options.siteUrl,
      })
      const send = mailer.send({ to: access.ownerEmail, ...email }).catch((error: unknown) => {
        // The customer sees the same answer either way; staff must hear of it.
        log('mail_failed', { code: error instanceof MailerError ? error.code : 'ERROR' })
      })
      if (background) background(send)
      else await send
    }
    return describe(pending)
  }

  async function createSession(request: Request) {
    requireSameOrigin(request)
    const body = await readJson(request)
    const trackingCode = normalize(body.trackingCode)
    const code = normalize(body.code)
    const ip = clientIp(request)
    if (ip) await check('failures-ip', ip, LIMITS.failuresPerIp)
    await check('failures', 'all', LIMITS.failuresGlobal)

    // Wrong, expired, spent and never-asked-for codes, and jobs without an owner email, all fail alike.
    const fail = async (): Promise<never> => {
      if (ip) await record('failures-ip', ip, LIMITS.failuresPerIp)
      await record('failures', 'all', LIMITS.failuresGlobal)
      throw new ApiError('AUTH_FAILED')
    }

    if (!TRACKING_FORMAT.test(trackingCode) || !OTP_FORMAT.test(code)) return fail()
    const raw = await store.get(codeKey(trackingCode))
    const pending = raw ? (JSON.parse(raw) as PendingCode) : null
    if (!pending || pending.expiresAt <= now()) return fail()
    if (!timingSafeEqual(await codeHash(trackingCode, code), pending.hash)) {
      pending.attempts += 1
      if (pending.attempts >= MAX_ATTEMPTS) await store.delete(codeKey(trackingCode))
      else await store.set(codeKey(trackingCode), JSON.stringify(pending), pending.expiresAt - now())
      return fail()
    }

    // Read the owner before spending the code, so an ERP outage does not use it up.
    const access = await fromBridge(() => bridge.access(trackingCode), null)
    if (!access?.ownerEmail) return fail()
    // Only one request can remove the code, so it signs in once.
    if (!(await store.delete(codeKey(trackingCode)))) return fail()

    const token = randomToken()
    const expiresAt = now() + SESSION_TTL
    const session: Session = { email: access.ownerEmail.trim().toLowerCase(), trackingCode, accessVersion: access.accessVersion, expiresAt }
    await store.set(await sessionKey(token), JSON.stringify(session), SESSION_TTL)
    return json(201, { data: { expiresAt: new Date(expiresAt).toISOString() } }, { 'Set-Cookie': sessionCookie(token, SESSION_TTL) })
  }

  async function getJob(request: Request) {
    const { key, session } = await loadSession(request)
    const job = await fromBridge(() => bridge.job(session.trackingCode), null)
    // A job the ERP no longer shows (withdrawn, or closed too long ago) ends the session.
    if (!job) {
      await store.delete(key)
      throw new ApiError('SESSION_EXPIRED')
    }
    await requireAccess(key, session, job)
    return json(200, { data: job.projection })
  }

  async function switchJob(request: Request) {
    requireSameOrigin(request)
    const { key, session } = await loadSession(request)
    const trackingCode = normalize((await readJson(request)).trackingCode)
    if (!TRACKING_FORMAT.test(trackingCode)) throw new ApiError('INVALID_REQUEST')
    await check('switch-failures', key, LIMITS.switchFailuresPerSession)
    const access = await fromBridge(() => bridge.access(trackingCode), null)
    // Another owner's job and a code that names no job are refused alike.
    if (!access || !sameEmail(access.ownerEmail, session.email)) {
      await record('switch-failures', key, LIMITS.switchFailuresPerSession)
      throw new ApiError('OTP_REQUIRED')
    }
    const next: Session = { ...session, trackingCode, accessVersion: access.accessVersion }
    await store.set(key, JSON.stringify(next), session.expiresAt - now())
    return json(200, { data: { expiresAt: new Date(session.expiresAt).toISOString() } })
  }

  async function getAttachment(request: Request, attachmentId: string) {
    const { key, session } = await loadSession(request)
    if (!ATTACHMENT_FORMAT.test(attachmentId)) throw new ApiError('NOT_FOUND')
    const file = await fromBridge(() => bridge.file(session.trackingCode, attachmentId), 'NOT_FOUND')
    await requireAccess(key, session, file!)
    if (!FILE_TYPES.has(file!.mimeType)) throw new ApiError('NOT_FOUND')
    const bytes = Uint8Array.from(atob(file!.base64), (character) => character.charCodeAt(0))
    const fallback = file!.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 100) || 'file'
    return new Response(bytes, {
      status: 200,
      headers: {
        ...BASE_HEADERS,
        'Content-Type': file!.mimeType,
        'Content-Length': String(bytes.byteLength),
        'Content-Disposition': `inline; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(file!.name)}`,
      },
    })
  }

  async function endSession(request: Request) {
    requireSameOrigin(request)
    const token = cookieFrom(request)
    if (token) await store.delete(await sessionKey(token))
    return new Response(null, { status: 204, headers: { ...BASE_HEADERS, 'Set-Cookie': clearedCookie() } })
  }

  async function route(request: Request) {
    const path = new URL(request.url).pathname.replace(/\/+$/, '')
    const method = request.method
    if (path === '/api/tracking/codes' && method === 'POST') return requestCode(request)
    if (path === '/api/tracking/sessions' && method === 'POST') return createSession(request)
    if (path === '/api/tracking/job' && method === 'GET') return getJob(request)
    if (path === '/api/tracking/sessions/current/job' && method === 'PUT') return switchJob(request)
    if (path === '/api/tracking/sessions/current' && method === 'DELETE') return endSession(request)
    const attachment = /^\/api\/tracking\/attachments\/([^/]+)$/.exec(path)
    if (attachment && method === 'GET') return getAttachment(request, decodeURIComponent(attachment[1]!))
    throw new ApiError('NOT_FOUND')
  }

  return {
    async handle(request: Request): Promise<Response> {
      try {
        return await route(request)
      } catch (error) {
        const code = error instanceof ApiError ? error.code : 'UPSTREAM_UNAVAILABLE'
        if (!(error instanceof ApiError)) log('unexpected_error', { name: error instanceof Error ? error.name : 'unknown' })
        const headers = error instanceof ApiError ? { ...error.headers } : {}
        // A session the server no longer accepts is also cleared from the browser.
        if (code === 'SESSION_EXPIRED') headers['Set-Cookie'] = clearedCookie()
        return json(STATUS[code], { error: { code, message: MESSAGES[code], requestId: `req_${randomToken(9)}` } }, headers)
      }
    },
  }
}

export type TrackingApi = ReturnType<typeof createTrackingApi>
