import { hmacHex, randomToken } from './crypto.js'

/** The bridge's own error codes (ERP `bridge/README.md`). */
export type BridgeErrorCode = 'BAD_REQUEST' | 'UNAUTHORIZED' | 'NOT_FOUND' | 'UNAVAILABLE'

export class BridgeError extends Error {
  readonly code: BridgeErrorCode

  constructor(code: BridgeErrorCode) {
    super(`Bridge answered ${code}`)
    this.name = 'BridgeError'
    this.code = code
  }
}

/**
 * Who may open a job, read live from the ERP: the owner's email (null when the
 * consignor has none) and the job's access version, which the ERP raises when
 * that email changes or staff sign the job out of tracking.
 */
export interface JobAccess {
  ownerEmail: string | null
  accessVersion: string
}

/** The customer snapshot (API contract, schemaVersion "0"); the BFF passes it through untouched. */
export type CustomerProjection = Record<string, unknown>

export interface BridgeFile extends JobAccess {
  attachmentId: string
  name: string
  mimeType: string
  size: number
  base64: string
}

/** The three operations the ERP bridge opens. Unknown codes, withdrawn jobs and jobs closed too long ago all throw NOT_FOUND. */
export interface BridgeClient {
  job(trackingCode: string): Promise<JobAccess & { projection: CustomerProjection }>
  access(trackingCode: string): Promise<JobAccess>
  file(trackingCode: string, attachmentId: string): Promise<BridgeFile>
}

const BRIDGE_ERRORS: BridgeErrorCode[] = ['BAD_REQUEST', 'UNAUTHORIZED', 'NOT_FOUND', 'UNAVAILABLE']

function readAccess(data: Record<string, unknown>): JobAccess {
  const { ownerEmail, accessVersion } = data
  if (ownerEmail !== null && typeof ownerEmail !== 'string') throw new BridgeError('UNAVAILABLE')
  if (typeof accessVersion !== 'string' && typeof accessVersion !== 'number') throw new BridgeError('UNAVAILABLE')
  return { ownerEmail: ownerEmail || null, accessVersion: String(accessVersion) }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * How long a bridge call may take. The first read after the ERP spreadsheet
 * has been idle a while takes the Sheets API 10–15 s (measured 2026-12-21:
 * 12.3 s cold, 2.7–3.9 s warm), so 10 s turned the first customer of the
 * day away. vercel.json gives the functions room for it (maxDuration).
 */
export const BRIDGE_TIMEOUT_MS = 25_000

export interface HttpBridgeOptions {
  url: string
  secret: string
  fetch?: typeof fetch
  now?: () => number
  timeoutMs?: number
}

/**
 * Calls the ERP's Apps Script bridge. Each request is a POST of
 * `{ payload, sig }`, where payload is the JSON of `{ op, ts, nonce, args }`
 * and sig its hex HMAC-SHA256 with the shared secret. Apps Script answers every
 * request with HTTP 200 after a redirect, so the outcome is in the body:
 * `{ ok: true, data }` or `{ ok: false, error }`. Anything else, including a
 * network failure or a timeout, counts as UNAVAILABLE.
 */
export class HttpBridgeClient implements BridgeClient {
  private readonly options: HttpBridgeOptions
  private readonly fetch: typeof fetch
  private readonly now: () => number

  constructor(options: HttpBridgeOptions) {
    this.options = options
    this.fetch = options.fetch ?? fetch
    this.now = options.now ?? Date.now
  }

  private async call(op: string, args: Record<string, string>) {
    const payload = JSON.stringify({ op, ts: this.now(), nonce: randomToken(24), args })
    const sig = await hmacHex(this.options.secret, payload)
    let answer: unknown
    try {
      const response = await this.fetch(this.options.url, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload, sig }),
        signal: AbortSignal.timeout(this.options.timeoutMs ?? BRIDGE_TIMEOUT_MS),
      })
      if (!response.ok) throw new BridgeError('UNAVAILABLE')
      answer = await response.json()
    } catch (error) {
      if (error instanceof BridgeError) throw error
      throw new BridgeError('UNAVAILABLE')
    }
    if (!isObject(answer)) throw new BridgeError('UNAVAILABLE')
    if (answer.ok === true && isObject(answer.data)) return answer.data
    const code = BRIDGE_ERRORS.find((item) => item === answer.error)
    throw new BridgeError(code ?? 'UNAVAILABLE')
  }

  async job(trackingCode: string) {
    const data = await this.call('job', { trackingCode })
    if (!isObject(data.projection)) throw new BridgeError('UNAVAILABLE')
    return { ...readAccess(data), projection: data.projection }
  }

  async access(trackingCode: string) {
    return readAccess(await this.call('access', { trackingCode }))
  }

  async file(trackingCode: string, attachmentId: string) {
    const data = await this.call('file', { trackingCode, attachmentId })
    const { name, mimeType, size, base64 } = data
    if (typeof name !== 'string' || typeof mimeType !== 'string' || typeof base64 !== 'string' || typeof size !== 'number') {
      throw new BridgeError('UNAVAILABLE')
    }
    return { ...readAccess(data), attachmentId, name, mimeType, size, base64 }
  }
}
