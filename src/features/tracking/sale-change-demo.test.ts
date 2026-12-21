import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getDemoJobFixture } from '@/data/fixtures'
import type { JobStatus, TrackingSession } from '@/types/tracking'
import { canRequestDemoSaleChange, createDemoSaleChangeStore, getDemoAskingPrice } from './sale-change-demo'

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
    values,
  }
}

const buyout = { kind: 'BUYOUT' as const, requestedPrice: null, note: '' }
const reduction = { kind: 'REDUCE_PRICE' as const, requestedPrice: 380_000, note: '  ขอปรับราคา  ' }

describe('local demo sale-change requests', () => {
  let session: TrackingSession | null

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T10:00:00+07:00'))
    session = { expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() }
  })

  afterEach(() => vi.useRealTimers())

  it('allows only open demo consignments and keeps asking price separate from settlement net', () => {
    const listed = getDemoJobFixture('listed')
    for (const status of ['CONTRACTED', 'IN_REPAIR', 'READY', 'LISTED'] satisfies JobStatus[]) {
      expect(canRequestDemoSaleChange({ ...listed, currentStatus: status })).toBe(true)
    }
    for (const status of ['INTAKE', 'INSPECTED', 'RESERVED', 'DELIVERED', 'SOLD', 'SETTLED', 'PAID', 'RETURNED'] satisfies JobStatus[]) {
      expect(canRequestDemoSaleChange({ ...listed, currentStatus: status })).toBe(false)
    }
    expect(canRequestDemoSaleChange({ ...listed, isDemo: false })).toBe(false)
    expect(canRequestDemoSaleChange({ ...listed, demoScenario: null })).toBe(false)
    expect(getDemoAskingPrice(listed)).toBe(390_000)
    expect(getDemoAskingPrice(getDemoJobFixture('servicing'))).toBe(390_000)
    expect(getDemoAskingPrice(getDemoJobFixture('settled'))).toBeNull()
    expect(getDemoAskingPrice({ ...listed, isDemo: false })).toBeNull()
  })

  it('preserves separate pending requests across same-session job switching and reloads without changing jobs', () => {
    const storage = memoryStorage()
    const store = createDemoSaleChangeStore(storage, () => session)
    const listed = getDemoJobFixture('listed')
    const before = structuredClone(listed)
    const first = store.submit(listed, reduction)
    const second = store.submit(getDemoJobFixture('servicing'), buyout)
    expect(first).toMatchObject({ kind: 'REDUCE_PRICE', requestedPrice: 380_000, note: 'ขอปรับราคา', status: 'PENDING' })
    expect(second.trackingCode).not.toBe(first.trackingCode)
    expect(listed).toEqual(before)
    expect(store.get(first.trackingCode)).toEqual(first)
    const reloaded = createDemoSaleChangeStore(storage, () => session)
    expect(reloaded.get(first.trackingCode)).toEqual(first)
    expect(reloaded.get(second.trackingCode)).toEqual(second)
    expect(() => reloaded.submit(listed, buyout)).toThrow(expect.objectContaining({ code: 'DUPLICATE' }))
    first.note = 'caller mutation'
    expect(store.get(listed.trackingCode)?.note).toBe('ขอปรับราคา')
  })

  it.each([0, -1, 390_000, 400_000, 380_000.5, NaN, Infinity, null])('rejects invalid reduced price %s', (requestedPrice) => {
    const store = createDemoSaleChangeStore(null, () => session)
    expect(() => store.submit(getDemoJobFixture('listed'), { ...reduction, requestedPrice }))
      .toThrow(expect.objectContaining({ code: 'INVALID_PRICE' }))
  })

  it('requires buyout price to be null, limits notes, and rejects unavailable jobs', () => {
    const store = createDemoSaleChangeStore(null, () => session)
    expect(() => store.submit(getDemoJobFixture('listed'), { ...buyout, requestedPrice: 380_000 }))
      .toThrow(expect.objectContaining({ code: 'INVALID_PRICE' }))
    expect(() => store.submit(getDemoJobFixture('listed'), { ...buyout, note: 'ก'.repeat(501) }))
      .toThrow(expect.objectContaining({ code: 'INVALID_NOTE' }))
    expect(() => store.submit(getDemoJobFixture('selling'), buyout))
      .toThrow(expect.objectContaining({ code: 'UNAVAILABLE' }))
    expect(() => store.submit({ ...getDemoJobFixture('listed'), isDemo: false }, buyout))
      .toThrow(expect.objectContaining({ code: 'UNAVAILABLE' }))
  })

  it('clears requests on a new session, logout or expiration and rechecks session before submission', () => {
    const storage = memoryStorage()
    const store = createDemoSaleChangeStore(storage, () => session)
    const job = getDemoJobFixture('listed')
    store.submit(job, buyout)
    session = { expiresAt: new Date(Date.now() + 16 * 60_000).toISOString() }
    expect(store.get(job.trackingCode)).toBeNull()
    expect(storage.values.size).toBe(0)
    store.submit(job, buyout)
    session = null
    expect(store.get(job.trackingCode)).toBeNull()
    expect(() => store.submit(job, buyout)).toThrow(expect.objectContaining({ code: 'SESSION_EXPIRED' }))
    session = { expiresAt: new Date(Date.now() + 60_000).toISOString() }
    store.submit(job, buyout)
    vi.advanceTimersByTime(60_000)
    expect(store.get(job.trackingCode)).toBeNull()
    expect(() => store.submit(job, buyout)).toThrow(expect.objectContaining({ code: 'SESSION_EXPIRED' }))
  })

  it('discards malformed or invalid persisted records', () => {
    const storage = memoryStorage()
    const job = getDemoJobFixture('listed')
    createDemoSaleChangeStore(storage, () => session).submit(job, buyout)
    const [key, raw] = [...storage.values][0]!
    const envelope = JSON.parse(raw)
    envelope.requestsByTrackingCode[job.trackingCode].requestedPrice = 123
    storage.setItem(key, JSON.stringify(envelope))
    expect(createDemoSaleChangeStore(storage, () => session).get(job.trackingCode)).toBeNull()
    storage.setItem(key, '{broken')
    expect(createDemoSaleChangeStore(storage, () => session).get(job.trackingCode)).toBeNull()
    expect(storage.values.size).toBe(0)
  })

  it('continues in memory when storage is absent, blocked or becomes full', () => {
    const job = getDemoJobFixture('listed')
    const blocked = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
      removeItem: () => { throw new Error('blocked') },
    }
    const full = { ...memoryStorage(), setItem: () => { throw new Error('full') } }
    for (const storage of [null, blocked, full]) {
      const store = createDemoSaleChangeStore(storage, () => session)
      const request = store.submit(job, buyout)
      expect(store.get(job.trackingCode)).toEqual(request)
      expect(() => store.submit(job, buyout)).toThrow(expect.objectContaining({ code: 'DUPLICATE' }))
    }
  })
})
