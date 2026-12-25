import { describe, expect, it } from 'vitest';
import { createTrackingApi } from '../../server/app';
import { FakeBridge } from '../../server/fake-bridge';
import { FakeMailer } from '../../server/mailer';
import { MemoryStore } from '../../server/store';
import type { TrackingProjection } from '../types/tracking';
import { createHttpTrackingAdapter, toTrackingJob } from './http-tracking-adapter';
import { TrackingAdapterError } from './mock-tracking-adapter';

const ORIGIN = 'https://track.example';
const A1 = 'CT-DEMA-2345';
const A2 = 'CT-DEMB-2345';
const B1 = 'CT-DEMD-2345';

/**
 * The adapter against the real BFF in this process, with the demo jobs as the
 * ERP bridge. The fetch stands in for the browser: it adds the page's origin
 * and keeps the session cookie the server sets.
 */
function setup() {
  const bridge = new FakeBridge();
  const mailer = new FakeMailer();
  const api = createTrackingApi({
    store: new MemoryStore(),
    bridge,
    mailer,
    secret: 'adapter-test-secret-long-enough-123',
    siteUrl: ORIGIN,
    logoUrl: `${ORIGIN}/brand/conrad-time-logo-gold.png`,
    log: () => undefined,
  });
  let cookie = '';
  const inflight: Promise<Response>[] = [];
  const browserFetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set('origin', ORIGIN);
    headers.set('sec-fetch-site', 'same-origin');
    if (cookie) headers.set('cookie', cookie);
    const response = await api.handle(new Request(new URL(String(input), ORIGIN), { method: init.method, body: init.body, headers }));
    const set = response.headers.get('set-cookie');
    if (set) {
      const pair = set.split(';')[0]!;
      cookie = pair.endsWith('=') ? '' : pair;
    }
    return response;
  };
  const fetchImpl = ((input: RequestInfo | URL, init?: RequestInit) => {
    const response = browserFetch(input, init);
    inflight.push(response);
    return response;
  }) as typeof fetch;
  const stored = new Map<string, string>();
  const store = { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value), removeItem: (key: string) => void stored.delete(key) };
  const adapter = createHttpTrackingAdapter(fetchImpl, store);
  const signIn = async (trackingCode: string) => {
    await adapter.requestCode(trackingCode);
    return adapter.createSession({ trackingCode, code: mailer.sent.at(-1)!.subject.slice(0, 6) });
  };
  /** Waits for requests the adapter sent without waiting, such as the sign-out. */
  const settle = () => Promise.all(inflight);
  return { adapter, bridge, mailer, stored, signIn, settle, cookie: () => cookie };
}

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return error instanceof TrackingAdapterError ? error.code : 'PLAIN_ERROR';
  }
  return 'NO_ERROR';
};

describe('the HTTP tracking adapter', () => {
  it('asks for a code without ever getting it back, and signs in with the emailed one', async () => {
    const { adapter, signIn, stored, cookie } = setup();
    const request = await adapter.requestCode(A1);
    expect(Object.keys(request)).toEqual(['expiresAt', 'resendAfter']);
    const session = await signIn(A1);
    expect(adapter.currentSession()).toEqual(session);
    // Only the expiry is kept in the tab; the session itself is the HttpOnly cookie.
    expect([...stored.values()]).toEqual([String(Date.parse(session.expiresAt))]);
    expect(cookie()).toMatch(/^tracking_session=/);
  });

  it('shows the snapshot as a real job: illustrative image, no demo wording, files not fetched yet', async () => {
    const { adapter, signIn } = setup();
    await signIn(A1);
    const job = await adapter.getJob();
    expect(job).toMatchObject({ trackingCode: A1, isDemo: false, demoScenario: null, ownerEmailMasked: 's•••@example.com' });
    expect(job.watch.imageUrl).toBe('/images/watch-editorial.jpg');
    expect(job.watch.imageUrls[0]).toBe(job.watch.imageUrl);
    // As the ERP publishes today: no files until the shop allows evidence kinds.
    expect(job.attachments).toEqual([]);
  });

  it('turns the contract\'s errors into TrackingAdapterError and the rest into plain failures', async () => {
    const { adapter, signIn, bridge } = setup();
    await adapter.requestCode(A1);
    expect(await codeOf(adapter.createSession({ trackingCode: A1, code: 'AAAAAA' }))).toBe('AUTH_FAILED');
    await signIn(A1);
    expect(await codeOf(adapter.switchJob(B1))).toBe('OTP_REQUIRED');
    bridge.unavailable = true;
    expect(await codeOf(adapter.getJob())).toBe('PLAIN_ERROR');
  });

  it('switches to the same owner\'s job and keeps the expiry', async () => {
    const { adapter, signIn } = setup();
    const session = await signIn(A1);
    expect(await adapter.switchJob(A2)).toEqual(session);
    expect((await adapter.getJob()).trackingCode).toBe(A2);
  });

  it('forgets the session when the server ends it', async () => {
    const { adapter, signIn, bridge } = setup();
    await signIn(A1);
    bridge.setOwnerEmail(A1, 'someone.else@example.com');
    expect(await codeOf(adapter.getJob())).toBe('SESSION_EXPIRED');
    expect(adapter.currentSession()).toBeNull();
  });

  it('fetches a listed file when opened and shows it from a blob URL', async () => {
    const { adapter, signIn, bridge } = setup();
    bridge.addFile(A1, { attachmentId: 'CSA1', kind: 'INTAKE', name: 'intake.jpg', mimeType: 'image/jpeg', base64: btoa('jpeg'), eventType: 'INTAKE' });
    await signIn(A1);
    const job = await adapter.getJob();
    expect(job.timeline.find((event) => event.type === 'INTAKE')!.attachmentIds).toEqual(['CSA1']);
    const file = await adapter.getAttachment('CSA1');
    expect(file.assetUrl).toMatch(/^blob:/);
    expect(file.mimeType).toBe('image/jpeg');
    expect(await (await fetch(file.assetUrl!)).text()).toBe('jpeg');
    expect(await codeOf(adapter.getAttachment('not-listed'))).toBe('NOT_FOUND');
  });

  it('signs out on the server too', async () => {
    const { adapter, signIn, settle, cookie } = setup();
    await signIn(A1);
    adapter.clearSession();
    await settle();
    expect(adapter.currentSession()).toBeNull();
    expect(cookie()).toBe('');
    expect(await codeOf(adapter.getJob())).toBe('SESSION_EXPIRED');
  });

  it('refuses a snapshot of a contract version it does not know', () => {
    expect(() => toTrackingJob({ schemaVersion: '1' } as unknown as TrackingProjection)).toThrow();
  });
});
