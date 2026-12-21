import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { BRIDGE_TIMEOUT_MS, BridgeError, HttpBridgeClient } from './bridge'
import { hmacHex } from './crypto'

const SECRET = 'bridge-secret-shared-with-the-erp-0123'
const URL_ = 'https://script.google.com/macros/s/EXAMPLE/exec'

/** A fetch that records each request and answers with `answer`. */
function fakeFetch(answer: () => Response | Promise<Response>) {
  const requests: { url: string; init: RequestInit }[] = []
  const fetch = (async (url: string, init: RequestInit) => {
    requests.push({ url, init })
    return answer()
  }) as unknown as typeof globalThis.fetch
  return { fetch, requests }
}

const ok = (data: unknown) => () => Response.json({ ok: true, data })

describe('the ERP bridge client', () => {
  it('waits long enough for a cold spreadsheet, and the functions are allowed to wait that long', () => {
    expect(BRIDGE_TIMEOUT_MS).toBeGreaterThanOrEqual(20_000)
    const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
    // The bridge call plus the store's own calls (5 s timeout each) must fit.
    expect(vercel.functions['api/**/*.ts'].maxDuration * 1000).toBeGreaterThanOrEqual(BRIDGE_TIMEOUT_MS + 5_000)
  })

  it('signs the exact payload string and follows the Apps Script redirect', async () => {
    const { fetch, requests } = fakeFetch(ok({ ownerEmail: 'owner@example.com', accessVersion: 3 }))
    const client = new HttpBridgeClient({ url: URL_, secret: SECRET, fetch, now: () => 1_762_225_200_000 })
    expect(await client.access('CT-DEMA-2345')).toEqual({ ownerEmail: 'owner@example.com', accessVersion: '3' })

    const { url, init } = requests[0]!
    expect(url).toBe(URL_)
    expect(init.method).toBe('POST')
    expect(init.redirect).toBe('follow')
    const { payload, sig } = JSON.parse(init.body as string) as { payload: string; sig: string }
    expect(sig).toBe(await hmacHex(SECRET, payload))
    const request = JSON.parse(payload) as { op: string; ts: number; nonce: string; args: unknown }
    expect(request).toMatchObject({ op: 'access', ts: 1_762_225_200_000, args: { trackingCode: 'CT-DEMA-2345' } })
    expect(request.nonce).toMatch(/^[A-Za-z0-9_-]{16,128}$/)
  })

  it('uses a new nonce for every call', async () => {
    const { fetch, requests } = fakeFetch(ok({ ownerEmail: null, accessVersion: '1' }))
    const client = new HttpBridgeClient({ url: URL_, secret: SECRET, fetch })
    await client.access('CT-DEMA-2345')
    await client.access('CT-DEMA-2345')
    const nonces = requests.map(({ init }) => (JSON.parse((JSON.parse(init.body as string) as { payload: string }).payload) as { nonce: string }).nonce)
    expect(new Set(nonces).size).toBe(2)
  })

  it('reads the job and the file operations', async () => {
    const projection = { schemaVersion: '0', trackingCode: 'CT-DEMA-2345' }
    const job = new HttpBridgeClient({ url: URL_, secret: SECRET, fetch: fakeFetch(ok({ projection, ownerEmail: 'a@example.com', accessVersion: 1 })).fetch })
    expect(await job.job('CT-DEMA-2345')).toEqual({ projection, ownerEmail: 'a@example.com', accessVersion: '1' })

    const fileData = { attachmentId: 'CSA1', name: 'a.jpg', mimeType: 'image/jpeg', size: 3, base64: 'YWJj', ownerEmail: 'a@example.com', accessVersion: 1 }
    const file = new HttpBridgeClient({ url: URL_, secret: SECRET, fetch: fakeFetch(ok(fileData)).fetch })
    expect(await file.file('CT-DEMA-2345', 'CSA1')).toEqual({ ...fileData, accessVersion: '1' })
  })

  it('turns the bridge\'s errors into BridgeError and anything unexpected into UNAVAILABLE', async () => {
    const codeOf = async (answer: () => Response | Promise<Response>) => {
      const client = new HttpBridgeClient({ url: URL_, secret: SECRET, fetch: fakeFetch(answer).fetch })
      try {
        await client.access('CT-DEMA-2345')
      } catch (error) {
        return error instanceof BridgeError ? error.code : 'OTHER'
      }
      return 'NO_ERROR'
    }
    expect(await codeOf(() => Response.json({ ok: false, error: 'NOT_FOUND' }))).toBe('NOT_FOUND')
    expect(await codeOf(() => Response.json({ ok: false, error: 'UNAUTHORIZED' }))).toBe('UNAUTHORIZED')
    expect(await codeOf(() => Response.json({ ok: false, error: 'SOMETHING_NEW' }))).toBe('UNAVAILABLE')
    expect(await codeOf(() => new Response('<html>Sign in</html>', { status: 200 }))).toBe('UNAVAILABLE')
    expect(await codeOf(() => new Response('', { status: 500 }))).toBe('UNAVAILABLE')
    expect(await codeOf(() => Promise.reject(new TypeError('fetch failed')))).toBe('UNAVAILABLE')
    expect(await codeOf(() => Response.json({ ok: true, data: { ownerEmail: 5, accessVersion: 1 } }))).toBe('UNAVAILABLE')
  })
})
