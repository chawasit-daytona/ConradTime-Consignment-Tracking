import type { DemoScenarioKey, JobStatus, TrackingJob, TrackingSession } from '@/types/tracking'

export type SaleChangeKind = 'BUYOUT' | 'REDUCE_PRICE'

export interface DemoSaleChangeInput {
  kind: SaleChangeKind
  requestedPrice: number | null
  note: string
}

export interface DemoSaleChangeRequest extends DemoSaleChangeInput {
  id: string
  trackingCode: string
  createdAt: string
  status: 'PENDING'
}

export type DemoSaleChangeErrorCode = 'SESSION_EXPIRED' | 'INVALID_PRICE' | 'DUPLICATE' | 'UNAVAILABLE' | 'INVALID_NOTE'

const messages: Record<DemoSaleChangeErrorCode, string> = {
  SESSION_EXPIRED: 'หมดเวลาทดลอง กรุณาเปิดงานตัวอย่างใหม่อีกครั้ง',
  INVALID_PRICE: 'กรอกราคาขายใหม่เป็นจำนวนเต็มมากกว่า 0 และต่ำกว่าราคาขายปัจจุบัน',
  DUPLICATE: 'งานนี้มีคำขอตัวอย่างที่รอตรวจสอบอยู่แล้ว',
  UNAVAILABLE: 'สถานะงานนี้ยังไม่รองรับคำขอเปลี่ยนเงื่อนไขการขาย',
  INVALID_NOTE: 'กรอกหมายเหตุไม่เกิน 500 ตัวอักษร',
}

export class DemoSaleChangeError extends Error {
  readonly code: DemoSaleChangeErrorCode

  constructor(code: DemoSaleChangeErrorCode) {
    super(messages[code])
    this.name = 'DemoSaleChangeError'
    this.code = code
  }
}

const eligibleStatuses = new Set<JobStatus>(['CONTRACTED', 'IN_REPAIR', 'READY', 'LISTED'])
const knownScenarios = new Set<DemoScenarioKey>(['listed', 'servicing', 'selling', 'settled', 'paid', 'returned', 'reversed'])
/** Fictional asking price for the two editable demos; never the owner's approved net amount. */
const DEMO_ASKING_PRICE = 390_000
const STORAGE_KEY = 'ct-demo-sale-change-requests'
const trackingCodePattern = /^CT-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/

export function canRequestDemoSaleChange(job: TrackingJob): boolean {
  return job.isDemo && job.demoScenario !== null && knownScenarios.has(job.demoScenario) && eligibleStatuses.has(job.currentStatus)
}

export function getDemoAskingPrice(job: TrackingJob): number | null {
  return canRequestDemoSaleChange(job) && (job.demoScenario === 'listed' || job.demoScenario === 'servicing')
    ? DEMO_ASKING_PRICE
    : null
}

type SessionStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type Requests = Record<string, DemoSaleChangeRequest>

function validStoredRequest(value: unknown, trackingCode: string): value is DemoSaleChangeRequest {
  if (!value || typeof value !== 'object') return false
  const request = value as Partial<DemoSaleChangeRequest>
  return trackingCodePattern.test(trackingCode)
    && request.trackingCode === trackingCode
    && typeof request.id === 'string' && request.id.length > 0
    && typeof request.createdAt === 'string' && Number.isFinite(Date.parse(request.createdAt))
    && Date.parse(request.createdAt) <= Date.now()
    && request.status === 'PENDING'
    && typeof request.note === 'string' && request.note.length <= 500
    && ((request.kind === 'BUYOUT' && request.requestedPrice === null)
      || (request.kind === 'REDUCE_PRICE' && typeof request.requestedPrice === 'number'
        && Number.isSafeInteger(request.requestedPrice) && request.requestedPrice > 0 && request.requestedPrice < DEMO_ASKING_PRICE))
}

/**
 * Local demonstration only: requests stay in this tab and are never delivered to staff.
 * The exact session expiry scopes the records, preserving same-session job switching and reloads.
 */
export function createDemoSaleChangeStore(storage: SessionStore | null, getSession: () => TrackingSession | null) {
  let sessionExpiresAt: string | null = null
  let requests: Requests = Object.create(null) as Requests
  let usableStorage = storage

  const clearStored = () => {
    try {
      usableStorage?.removeItem(STORAGE_KEY)
    } catch {
      usableStorage = null
    }
  }

  const synchronize = (): string | null => {
    const session = getSession()
    const expiry = session ? Date.parse(session.expiresAt) : NaN
    if (!session || !Number.isFinite(expiry) || expiry <= Date.now()) {
      sessionExpiresAt = null
      requests = Object.create(null) as Requests
      clearStored()
      return null
    }
    if (sessionExpiresAt === session.expiresAt) return sessionExpiresAt

    sessionExpiresAt = session.expiresAt
    requests = Object.create(null) as Requests
    try {
      const raw = usableStorage?.getItem(STORAGE_KEY)
      if (!raw) return sessionExpiresAt
      const parsed: unknown = JSON.parse(raw)
      const envelope = parsed as { version?: unknown; sessionExpiresAt?: unknown; requestsByTrackingCode?: unknown } | null
      if (!envelope || envelope.version !== 1 || envelope.sessionExpiresAt !== sessionExpiresAt
        || !envelope.requestsByTrackingCode || typeof envelope.requestsByTrackingCode !== 'object'
        || Array.isArray(envelope.requestsByTrackingCode)) {
        clearStored()
        return sessionExpiresAt
      }
      for (const [code, request] of Object.entries(envelope.requestsByTrackingCode)) {
        if (validStoredRequest(request, code)) requests[code] = { ...request }
      }
    } catch {
      // A malformed record is discarded; a blocked store falls back to memory.
      clearStored()
    }
    return sessionExpiresAt
  }

  return {
    get(trackingCode: string): DemoSaleChangeRequest | null {
      if (!synchronize()) return null
      const request = requests[trackingCode]
      return request ? { ...request } : null
    },

    submit(job: TrackingJob, input: DemoSaleChangeInput): DemoSaleChangeRequest {
      const expiry = synchronize()
      if (!expiry) throw new DemoSaleChangeError('SESSION_EXPIRED')
      if (!canRequestDemoSaleChange(job) || !trackingCodePattern.test(job.trackingCode)) throw new DemoSaleChangeError('UNAVAILABLE')
      if (requests[job.trackingCode]) throw new DemoSaleChangeError('DUPLICATE')
      if (typeof input.note !== 'string' || input.note.length > 500) throw new DemoSaleChangeError('INVALID_NOTE')
      if (input.kind !== 'BUYOUT' && input.kind !== 'REDUCE_PRICE') throw new DemoSaleChangeError('UNAVAILABLE')
      const askingPrice = getDemoAskingPrice(job)
      if ((input.kind === 'BUYOUT' && input.requestedPrice !== null)
        || (input.kind === 'REDUCE_PRICE' && (askingPrice === null || typeof input.requestedPrice !== 'number'
          || !Number.isSafeInteger(input.requestedPrice) || input.requestedPrice <= 0 || input.requestedPrice >= askingPrice))) {
        throw new DemoSaleChangeError('INVALID_PRICE')
      }

      const request: DemoSaleChangeRequest = {
        kind: input.kind,
        requestedPrice: input.requestedPrice,
        note: input.note.trim(),
        id: `demo-sale-${crypto.randomUUID()}`,
        trackingCode: job.trackingCode,
        createdAt: new Date().toISOString(),
        status: 'PENDING',
      }
      requests[job.trackingCode] = request
      try {
        usableStorage?.setItem(STORAGE_KEY, JSON.stringify({ version: 1, sessionExpiresAt: expiry, requestsByTrackingCode: requests }))
      } catch {
        // Keep the successful local submission in memory when storage is unavailable.
        usableStorage = null
      }
      return { ...request }
    },
  }
}
