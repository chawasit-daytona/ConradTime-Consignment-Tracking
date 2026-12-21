import { describe, expect, it } from 'vitest'
import { demoScenarios } from '../src/data/fixtures'
import { projectionProblems } from '../src/data/projection-check'
import { createTrackingApi } from './app'
import { readErpFixtures } from './erp-fixtures'
import { FakeBridge } from './fake-bridge'
import { FakeMailer } from './mailer'
import { MemoryStore } from './store'

const ORIGIN = 'https://track.example'
const SCENARIOS = ['listed', 'paid', 'returned', 'reversed', 'selling', 'servicing', 'settled']
const fixtures = readErpFixtures()
const byScenario = (scenario: string) => fixtures.find((fixture) => fixture.scenario === scenario)!

describe('the ERP\'s answers kept in fixtures/erp', () => {
  it('has one for each demo scenario', () => {
    expect(fixtures.map((fixture) => fixture.scenario)).toEqual(SCENARIOS)
  })

  it.each(SCENARIOS)('%s: is a customer snapshot as the contract has it', (scenario) => {
    const fixture = byScenario(scenario)
    expect(projectionProblems(fixture.projection)).toEqual([])
    expect(Object.keys(fixture).sort()).toEqual(['accessVersion', 'ownerEmail', 'projection', 'scenario'])
  })

  it('carries the same status and stages as the demo of the same scenario, by its own wording', () => {
    const statuses = Object.fromEntries(fixtures.map((fixture) => [fixture.scenario, fixture.projection.currentStatus]))
    expect(statuses).toEqual({
      listed: 'LISTED', servicing: 'IN_REPAIR', selling: 'RESERVED', settled: 'SETTLED', paid: 'PAID', returned: 'RETURNED', reversed: 'SETTLED',
    })
  })
})

describe('the demo jobs as the fake bridge serves them', () => {
  it.each(demoScenarios.map((scenario) => scenario.trackingCode))('%s: is a customer snapshot as the contract has it', async (trackingCode) => {
    const { projection } = await new FakeBridge().job(trackingCode)
    expect(projectionProblems(projection)).toEqual([])
  })
})

describe('the BFF over the ERP\'s answers', () => {
  function setup() {
    const bridge = new FakeBridge()
    for (const fixture of fixtures) bridge.addJob(fixture)
    const mailer = new FakeMailer()
    const api = createTrackingApi({
      store: new MemoryStore(),
      bridge,
      mailer,
      secret: 'test-secret-that-is-long-enough-123',
      siteUrl: ORIGIN,
      logoUrl: `${ORIGIN}/brand/conrad-time-logo-gold.png`,
    })
    const call = (method: string, path: string, { body, cookie }: { body?: unknown; cookie?: string } = {}) =>
      api.handle(new Request(`${ORIGIN}${path}`, {
        method,
        headers: {
          origin: ORIGIN,
          'x-real-ip': '203.0.113.7',
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...(cookie ? { cookie } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }))
    return { call, mailer }
  }

  it('signs the owner in with the emailed code and serves the ERP\'s snapshot untouched but for fetchedAt', async () => {
    const { call, mailer } = setup()
    const paid = byScenario('paid')
    expect((await call('POST', '/api/tracking/codes', { body: { trackingCode: paid.projection.trackingCode } })).status).toBe(202)
    expect(mailer.sent.at(-1)!.to).toBe(paid.ownerEmail)
    const code = mailer.sent.at(-1)!.subject.slice(0, 6)
    const session = await call('POST', '/api/tracking/sessions', { body: { trackingCode: paid.projection.trackingCode, code } })
    expect(session.status).toBe(201)
    const cookie = session.headers.get('set-cookie')!.split(';')[0]!

    const job = await call('GET', '/api/tracking/job', { cookie })
    expect(job.status).toBe(200)
    const { fetchedAt, ...served } = ((await job.json()) as { data: Record<string, unknown> }).data
    const { fetchedAt: _kept, ...published } = paid.projection
    expect(served).toEqual(published)
    expect(typeof fetchedAt).toBe('string')

    // Another job of the same owner opens without another code.
    const listed = byScenario('listed')
    const switched = await call('PUT', '/api/tracking/sessions/current/job', { cookie, body: { trackingCode: listed.projection.trackingCode } })
    expect(switched.status).toBe(200)
    const next = ((await (await call('GET', '/api/tracking/job', { cookie })).json()) as { data: { trackingCode: string; currentStatus: string } }).data
    expect([next.trackingCode, next.currentStatus]).toEqual([listed.projection.trackingCode, 'LISTED'])
  })
})
