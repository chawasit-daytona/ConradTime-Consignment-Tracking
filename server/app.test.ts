import { describe, expect, it } from 'vitest'
import { createTrackingApi, describeDevice, type TrackingApiOptions } from './app'
import { FakeBridge } from './fake-bridge'
import { FakeMailer, MailerError } from './mailer'
import { MemoryStore } from './store'

const ORIGIN = 'https://track.example'
// Owner A has CT-DEMA/F/G/B/C, owner B has CT-DEMD/E (src/data/fixtures.ts).
const A1 = 'CT-DEMA-2345'
const A2 = 'CT-DEMB-2345'
const B1 = 'CT-DEMD-2345'
const UNKNOWN = 'CT-ZZZZ-2345'
const MINUTE = 60_000

type CallOptions = { body?: unknown; cookie?: string; origin?: string | null; headers?: Record<string, string> }

function setup(overrides: Partial<TrackingApiOptions> = {}) {
  let time = Date.parse('2026-11-04T10:00:00+07:00')
  const now = () => time
  const store = new MemoryStore(now)
  const bridge = new FakeBridge(now)
  const mailer = new FakeMailer()
  const logs: string[] = []
  const api = createTrackingApi({
    store,
    bridge,
    mailer,
    secret: 'test-secret-that-is-long-enough-123',
    siteUrl: ORIGIN,
    logoUrl: `${ORIGIN}/brand/conrad-time-logo-gold.png`,
    now,
    log: (event) => logs.push(event),
    ...overrides,
  })

  const call = (method: string, path: string, { body, cookie, origin = ORIGIN, headers = {} }: CallOptions = {}) =>
    api.handle(new Request(`${ORIGIN}${path}`, {
      method,
      headers: {
        'x-real-ip': '203.0.113.7',
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(origin ? { origin } : {}),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }))

  const requestCode = (trackingCode: string) => call('POST', '/api/tracking/codes', { body: { trackingCode } })
  /** The code in the last email: its subject starts with it. */
  const lastCode = () => mailer.sent.at(-1)!.subject.slice(0, 6)
  const verify = (trackingCode: string, code: string, ip = '203.0.113.7') =>
    call('POST', '/api/tracking/sessions', { body: { trackingCode, code }, headers: { 'x-real-ip': ip } })
  const signIn = async (trackingCode: string) => {
    await requestCode(trackingCode)
    const response = await verify(trackingCode, lastCode())
    expect(response.status).toBe(201)
    return cookieOf(response)
  }

  return { api, store, bridge, mailer, logs, call, requestCode, lastCode, verify, signIn, advance: (ms: number) => { time += ms } }
}

const cookieOf = (response: Response) => response.headers.get('set-cookie')!.split(';')[0]!
const errorOf = async (response: Response) => ((await response.json()) as { error: { code: string } }).error.code

describe('asking for a one-time code', () => {
  it('answers 202 alike for real and unknown jobs, and emails only the owner of a real one', async () => {
    const { requestCode, mailer } = setup()
    const real = await requestCode(A1)
    const unknown = await requestCode(UNKNOWN)
    expect(real.status).toBe(202)
    expect(unknown.status).toBe(202)
    const realBody = (await real.json()) as { data: Record<string, string> }
    const unknownBody = (await unknown.json()) as { data: Record<string, string> }
    expect(Object.keys(realBody.data)).toEqual(['expiresAt', 'resendAfter'])
    expect(realBody.data).toEqual({ expiresAt: '2026-11-04T03:05:00.000Z', resendAfter: '2026-11-04T03:01:00.000Z' })
    expect(unknownBody).toEqual(realBody)
    expect(mailer.sent).toHaveLength(1)
    expect(mailer.sent[0]!.to).toBe('somchai.demo@example.com')
    expect(mailer.sent[0]!.subject).toMatch(/^[A-Z2-9]{6} คือรหัส OTP ของคุณ$/)
    expect(mailer.sent[0]!.html).toContain(`${ORIGIN}/#otp=${A1}.`)
    expect(mailer.sent[0]!.html).toContain('ใช้ได้ 5 นาที')
    expect(real.headers.get('cache-control')).toBe('private, no-store')
  })

  it('keeps the code already sent when asked again within a minute, and replaces it after', async () => {
    const { requestCode, mailer, lastCode, verify, advance } = setup()
    const first = (await (await requestCode(A1)).json()) as unknown
    const firstCode = lastCode()
    advance(30_000)
    expect(await (await requestCode(A1)).json()).toEqual(first)
    expect(mailer.sent).toHaveLength(1)
    advance(31_000)
    await requestCode(A1)
    expect(mailer.sent).toHaveLength(2)
    expect(await errorOf(await verify(A1, firstCode))).toBe('AUTH_FAILED')
  })

  it('sends at most five codes an hour per tracking code', async () => {
    const { requestCode, advance } = setup()
    for (let sent = 0; sent < 5; sent += 1) {
      expect((await requestCode(A1)).status).toBe(202)
      advance(MINUTE)
    }
    const refused = await requestCode(A1)
    expect(refused.status).toBe(429)
    expect(await errorOf(refused)).toBe('RATE_LIMITED')
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0)
  })

  it('refuses a malformed tracking code, and sends nothing for a job without an owner email', async () => {
    const { requestCode, bridge, mailer } = setup()
    expect(await errorOf(await requestCode('not-a-code'))).toBe('INVALID_REQUEST')
    bridge.setOwnerEmail(A1, null)
    expect((await requestCode(A1)).status).toBe(202)
    expect(mailer.sent).toHaveLength(0)
  })

  it('answers 503 when the ERP cannot be reached, and 202 when only the email fails', async () => {
    const failing = { async send() { throw new MailerError('TOKEN_REVOKED', 'revoked') } }
    const { requestCode, bridge, logs } = setup({ mailer: failing })
    bridge.unavailable = true
    expect(await errorOf(await requestCode(A1))).toBe('UPSTREAM_UNAVAILABLE')
    bridge.unavailable = false
    expect((await requestCode(A2)).status).toBe(202)
    expect(logs).toEqual(['bridge_unavailable', 'mail_failed'])
  })

  it('can send the email after answering', async () => {
    const tasks: Promise<unknown>[] = []
    const { requestCode, mailer } = setup({ background: (task) => tasks.push(task) })
    expect((await requestCode(A1)).status).toBe(202)
    await Promise.all(tasks)
    expect(mailer.sent).toHaveLength(1)
  })
})

describe('signing in', () => {
  it('sets an HttpOnly, Secure, same-site cookie for the API only, and returns just the expiry', async () => {
    const { requestCode, verify, lastCode } = setup()
    await requestCode(A1)
    const response = await verify(A1, lastCode().toLowerCase())
    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ data: { expiresAt: '2026-11-04T04:00:00.000Z' } })
    const cookie = response.headers.get('set-cookie')!
    expect(cookie).toMatch(/^tracking_session=[A-Za-z0-9_-]{43}; Path=\/api\/tracking; HttpOnly; SameSite=Strict; Max-Age=3600; Secure$/)
  })

  it('uses each code once and spends it after five wrong tries', async () => {
    const { requestCode, verify, lastCode, advance } = setup()
    await requestCode(A1)
    const code = lastCode()
    expect((await verify(A1, code)).status).toBe(201)
    expect(await errorOf(await verify(A1, code))).toBe('AUTH_FAILED')

    advance(MINUTE)
    await requestCode(A1)
    const next = lastCode()
    for (let tries = 0; tries < 5; tries += 1) expect(await errorOf(await verify(A1, next === 'AAAAAA' ? 'BBBBBB' : 'AAAAAA'))).toBe('AUTH_FAILED')
    expect(await errorOf(await verify(A1, next))).toBe('AUTH_FAILED')
  })

  it('accepts a code until its five-minute expiry', async () => {
    const { requestCode, verify, lastCode, advance } = setup()
    await requestCode(A1)
    const code = lastCode()
    advance(5 * MINUTE - 1)
    expect((await verify(A1, code)).status).toBe(201)

    await requestCode(A2)
    const late = lastCode()
    advance(5 * MINUTE)
    expect(await errorOf(await verify(A2, late))).toBe('AUTH_FAILED')
  })

  it('does not spend the code when the ERP cannot be reached', async () => {
    const { requestCode, verify, lastCode, bridge } = setup()
    await requestCode(A1)
    const code = lastCode()
    bridge.unavailable = true
    expect(await errorOf(await verify(A1, code))).toBe('UPSTREAM_UNAVAILABLE')
    bridge.unavailable = false
    expect((await verify(A1, code)).status).toBe(201)
  })

  it('stops an address after twenty failures in fifteen minutes', async () => {
    const { verify } = setup()
    for (let tries = 0; tries < 20; tries += 1) expect(await errorOf(await verify(A1, 'AAAAAA'))).toBe('AUTH_FAILED')
    expect(await errorOf(await verify(A1, 'AAAAAA'))).toBe('RATE_LIMITED')
    expect(await errorOf(await verify(A1, 'AAAAAA', '198.51.100.9'))).toBe('AUTH_FAILED')
  })
})

describe('the open session', () => {
  it('reads the job with the owner checked again, never cached', async () => {
    const { call, signIn } = setup()
    const cookie = await signIn(A1)
    const response = await call('GET', '/api/tracking/job', { cookie })
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const { data } = (await response.json()) as { data: Record<string, unknown> }
    expect(data.trackingCode).toBe(A1)
    expect(data.ownerEmailMasked).toBe('s•••@example.com')
    expect(data).not.toHaveProperty('isDemo')
    expect(await errorOf(await call('GET', '/api/tracking/job'))).toBe('SESSION_EXPIRED')
  })

  it('ends when the owner email changes or staff sign the job out', async () => {
    const { call, signIn, bridge } = setup()
    const cookie = await signIn(A1)
    bridge.setOwnerEmail(A1, 'new.owner@example.com')
    const response = await call('GET', '/api/tracking/job', { cookie })
    expect(await errorOf(response)).toBe('SESSION_EXPIRED')
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0')

    const again = await signIn(A2)
    bridge.signOut(A2)
    expect(await errorOf(await call('GET', '/api/tracking/job', { cookie: again }))).toBe('SESSION_EXPIRED')
  })

  it('switches to the same owner\'s job without a code, refuses others alike, and keeps the expiry', async () => {
    const { call, signIn, advance } = setup()
    const cookie = await signIn(A1)
    advance(30 * MINUTE)
    const switched = await call('PUT', '/api/tracking/sessions/current/job', { cookie, body: { trackingCode: A2.toLowerCase() } })
    expect(switched.status).toBe(200)
    expect(await switched.json()).toEqual({ data: { expiresAt: '2026-11-04T04:00:00.000Z' } })
    const job = (await (await call('GET', '/api/tracking/job', { cookie })).json()) as { data: { trackingCode: string } }
    expect(job.data.trackingCode).toBe(A2)

    for (const other of [B1, UNKNOWN]) {
      expect(await errorOf(await call('PUT', '/api/tracking/sessions/current/job', { cookie, body: { trackingCode: other } }))).toBe('OTP_REQUIRED')
    }
    expect((await call('GET', '/api/tracking/job', { cookie })).status).toBe(200)
    advance(30 * MINUTE - 1)
    expect((await call('GET', '/api/tracking/job', { cookie })).status).toBe(200)
    advance(1)
    const expired = await call('GET', '/api/tracking/job', { cookie })
    expect(await errorOf(expired)).toBe('SESSION_EXPIRED')
    expect(expired.headers.get('set-cookie')).toContain('Max-Age=0')
  })

  it('serves an allowed file as bytes, checked again each time', async () => {
    const { call, signIn, bridge } = setup()
    bridge.addFile(A1, { attachmentId: 'CSA1', kind: 'INTAKE', name: 'ภาพรับฝาก.jpg', mimeType: 'image/jpeg', base64: btoa('jpeg-bytes') })
    bridge.addFile(A1, { attachmentId: 'CSA2', kind: 'OTHER', name: 'page.html', mimeType: 'text/html', base64: btoa('<p>') })
    const cookie = await signIn(A1)
    const response = await call('GET', '/api/tracking/attachments/CSA1', { cookie })
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/jpeg')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('content-disposition')).toBe(`inline; filename="_.jpg"; filename*=UTF-8''${encodeURIComponent('ภาพรับฝาก.jpg')}`)
    expect(await response.text()).toBe('jpeg-bytes')

    expect(await errorOf(await call('GET', '/api/tracking/attachments/CSA2', { cookie }))).toBe('NOT_FOUND')
    expect(await errorOf(await call('GET', '/api/tracking/attachments/CSA9', { cookie }))).toBe('NOT_FOUND')
    bridge.unavailable = true
    expect(await errorOf(await call('GET', '/api/tracking/attachments/CSA1', { cookie }))).toBe('UPSTREAM_UNAVAILABLE')
  })

  it('signs out, again and again', async () => {
    const { call, signIn } = setup()
    const cookie = await signIn(A1)
    const out = await call('DELETE', '/api/tracking/sessions/current', { cookie })
    expect(out.status).toBe(204)
    expect(out.headers.get('set-cookie')).toContain('Max-Age=0')
    expect((await call('DELETE', '/api/tracking/sessions/current', { cookie })).status).toBe(204)
    expect(await errorOf(await call('GET', '/api/tracking/job', { cookie }))).toBe('SESSION_EXPIRED')
  })
})

describe('requests that change state', () => {
  it('must come from the site itself, as JSON', async () => {
    const { call } = setup({ allowedOrigins: ['https://www.track.example'] })
    const body = { trackingCode: A1 }
    expect(await errorOf(await call('POST', '/api/tracking/codes', { body, origin: null }))).toBe('INVALID_REQUEST')
    expect(await errorOf(await call('POST', '/api/tracking/codes', { body, origin: 'https://evil.example' }))).toBe('INVALID_REQUEST')
    expect(await errorOf(await call('POST', '/api/tracking/codes', { body, headers: { 'sec-fetch-site': 'cross-site' } }))).toBe('INVALID_REQUEST')
    expect((await call('POST', '/api/tracking/codes', { body, origin: 'https://www.track.example' })).status).toBe(202)
    const form = await call('POST', '/api/tracking/codes', { headers: { 'content-type': 'text/plain' } })
    expect(await errorOf(form)).toBe('INVALID_REQUEST')
  })

  it('answers unknown routes with 404', async () => {
    const { call } = setup()
    expect(await errorOf(await call('GET', '/api/tracking/codes'))).toBe('NOT_FOUND')
    expect(await errorOf(await call('GET', '/api/tracking/nothing'))).toBe('NOT_FOUND')
  })
})

describe('the device line in the email', () => {
  it('names the browser and system it recognises', () => {
    expect(describeDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15')).toBe('Safari บน macOS')
    expect(describeDevice('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36')).toBe('Chrome บน Android')
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0 Mobile/15E148 Safari/604.1')).toBe('Chrome บน iOS')
    expect(describeDevice(null)).toBeNull()
  })
})
