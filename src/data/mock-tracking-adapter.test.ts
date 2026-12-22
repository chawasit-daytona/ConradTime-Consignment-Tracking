import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockTrackingAdapter, demoScenarios, TrackingAdapterError } from './mock-tracking-adapter';
import type { DemoScenarioKey, StageKey, TrackingAdapter, TrackingJob, TrackingSessionInput } from '../types/tracking';

async function finishLatency<T>(request: Promise<T>): Promise<T> {
  const settled = request.then((value) => ({ value }), (error: unknown) => ({ error }));
  await vi.advanceTimersByTimeAsync(450);
  const result = await settled;
  if ('error' in result) throw result.error;
  return result.value;
}

function scenario(key: DemoScenarioKey) {
  return demoScenarios.find((item) => item.key === key)!;
}

/** Signs in the way the page does: ask for a code, then confirm the one the demo hands back in place of an email. */
async function signInAs(target: TrackingAdapter, key: DemoScenarioKey) {
  const { trackingCode } = scenario(key);
  const { demoCode } = await finishLatency(target.requestCode(trackingCode));
  return finishLatency(target.createSession({ trackingCode, code: demoCode! }));
}

const MINUTE = 60 * 1_000;

/** A code that is surely not the one sent. */
const wrongFor = (code: string | undefined) => (code === 'ZZZZZZ' ? 'YYYYYY' : 'ZZZZZZ');

const stageKeys: StageKey[] = ['INSPECTION', 'AGREEMENT', 'SERVICE', 'LISTING', 'SALE', 'PAYOUT'];

function stateOf(job: TrackingJob, key: StageKey) {
  return job.milestones.find((item) => item.key === key)?.state;
}

/** Stand-in for the tab's sessionStorage; entries() parses what was stored. */
function memoryStore() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => { items.set(key, value); },
    removeItem: (key: string) => { items.delete(key); },
    entries: () => [...items].map(([key, value]): [string, unknown] => {
      try {
        return [key, JSON.parse(value)];
      } catch {
        return [key, value];
      }
    }),
  };
}

describe('fictional frontend tracking adapter', () => {
  let adapter: TrackingAdapter;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-28T10:00:00+07:00'));
    adapter = createMockTrackingAdapter();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('makes codes of letters and digits, reads them without regard to case, and normalizes the tracking code', async () => {
    const plain = await finishLatency(adapter.requestCode(scenario('paid').trackingCode));
    expect(plain.demoCode).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$/);

    vi.spyOn(crypto, 'getRandomValues').mockImplementationOnce((array) => {
      (array as Uint8Array).set([0, 1, 2, 3, 29, 31]);
      return array;
    });
    const request = await finishLatency(adapter.requestCode(' ct-dema-2345 '));
    expect(request.demoCode).toBe('ABCD79');
    expect(Date.parse(request.expiresAt) - Date.now()).toBeLessThanOrEqual(5 * MINUTE);
    const auth = await finishLatency(adapter.createSession({ trackingCode: ' ct-dema-2345 ', code: ' abcd79 ' }));
    const job = await finishLatency(adapter.getJob());
    expect(job.trackingCode).toBe('CT-DEMA-2345');
    expect(job.currentStatus).toBe('LISTED');
    expect(job.isDemo).toBe(true);
    expect(Date.parse(auth.expiresAt)).toBeGreaterThan(Date.now());
    expect(auth).not.toHaveProperty('code');
    expect(job).not.toHaveProperty('code');
  });

  it('answers a request for a code alike whether or not the job exists, and fails alike', async () => {
    const real = await finishLatency(adapter.requestCode(scenario('listed').trackingCode));
    const unknown = await finishLatency(adapter.requestCode('CT-ZZZZ-9999'));
    expect(Object.keys(unknown).sort()).toEqual(Object.keys(real).sort());

    const wrongCode = await finishLatency(adapter.createSession({ trackingCode: scenario('listed').trackingCode, code: wrongFor(real.demoCode) })).catch((error: unknown) => error);
    const noJob = await finishLatency(adapter.createSession({ trackingCode: 'CT-ZZZZ-9999', code: unknown.demoCode! })).catch((error: unknown) => error);
    const neverAsked = await finishLatency(adapter.createSession({ trackingCode: scenario('paid').trackingCode, code: '123456' })).catch((error: unknown) => error);
    expect(wrongCode).toBeInstanceOf(TrackingAdapterError);
    expect(wrongCode).toMatchObject({ code: 'AUTH_FAILED' });
    expect(noJob).toMatchObject({ code: 'AUTH_FAILED', message: (wrongCode as Error).message });
    expect(neverAsked).toMatchObject({ code: 'AUTH_FAILED', message: (wrongCode as Error).message });
    await expect(finishLatency(adapter.getJob())).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  });

  it('uses each code once, keeps it within the minute and replaces it after', async () => {
    const { trackingCode } = scenario('listed');
    const first = await finishLatency(adapter.requestCode(trackingCode));
    const again = await finishLatency(adapter.requestCode(trackingCode));
    expect(again).toEqual(first);

    vi.setSystemTime(Date.now() + MINUTE);
    const second = await finishLatency(adapter.requestCode(trackingCode));
    expect(second.expiresAt).not.toBe(first.expiresAt);
    if (second.demoCode !== first.demoCode) {
      await expect(finishLatency(adapter.createSession({ trackingCode, code: first.demoCode! }))).rejects.toMatchObject({ code: 'AUTH_FAILED' });
    }
    await finishLatency(adapter.createSession({ trackingCode, code: second.demoCode! }));
    await expect(finishLatency(adapter.createSession({ trackingCode, code: second.demoCode! }))).rejects.toMatchObject({ code: 'AUTH_FAILED' });
  });

  it('lets a code asked for in one tab be used in another, as the email link does, but only once', async () => {
    const codeStore = memoryStore();
    const { trackingCode } = scenario('listed');
    const { demoCode } = await finishLatency(createMockTrackingAdapter(null, codeStore).requestCode(trackingCode));
    const otherTab = createMockTrackingAdapter(null, codeStore);
    await finishLatency(otherTab.createSession({ trackingCode, code: demoCode! }));
    expect((await finishLatency(otherTab.getJob())).trackingCode).toBe(trackingCode);
    expect(codeStore.entries()).toEqual([[expect.any(String), {}]]);
    await expect(finishLatency(createMockTrackingAdapter(null, codeStore).createSession({ trackingCode, code: demoCode! }))).rejects.toMatchObject({ code: 'AUTH_FAILED' });
  });

  it('expires a code after five minutes', async () => {
    const { trackingCode } = scenario('listed');
    const request = await finishLatency(adapter.requestCode(trackingCode));
    expect(Date.parse(request.expiresAt) - Date.parse(request.resendAfter)).toBe(4 * MINUTE);
    vi.setSystemTime(new Date(request.expiresAt));
    await expect(finishLatency(adapter.createSession({ trackingCode, code: request.demoCode! }))).rejects.toMatchObject({ code: 'AUTH_FAILED' });
  });

  it('spends a code after five wrong tries, and a new one can be asked for at once', async () => {
    const { trackingCode } = scenario('listed');
    const request = await finishLatency(adapter.requestCode(trackingCode));
    const wrong = wrongFor(request.demoCode);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(finishLatency(adapter.createSession({ trackingCode, code: wrong }))).rejects.toMatchObject({ code: 'AUTH_FAILED' });
    }
    await expect(finishLatency(adapter.createSession({ trackingCode, code: request.demoCode! }))).rejects.toMatchObject({ code: 'AUTH_FAILED' });
    await signInAs(adapter, 'listed');
  });

  it('sends at most five codes an hour per tracking code, real or not', async () => {
    for (const trackingCode of [scenario('listed').trackingCode, 'CT-ZZZZ-9999']) {
      for (let send = 0; send < 5; send += 1) {
        await finishLatency(adapter.requestCode(trackingCode));
        vi.setSystemTime(Date.now() + MINUTE);
      }
      await expect(finishLatency(adapter.requestCode(trackingCode))).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    }
    vi.setSystemTime(Date.now() + 60 * MINUTE);
    await signInAs(adapter, 'listed');
  });

  it('keeps the open session when opening another job fails', async () => {
    await signInAs(adapter, 'listed');
    const request = await finishLatency(adapter.requestCode(scenario('paid').trackingCode));
    const wrongCode = await finishLatency(adapter.createSession({ trackingCode: scenario('paid').trackingCode, code: wrongFor(request.demoCode) })).catch((error: unknown) => error);
    expect(wrongCode).toMatchObject({ code: 'AUTH_FAILED' });
    expect((await finishLatency(adapter.getJob())).trackingCode).toBe(scenario('listed').trackingCode);

    await signInAs(adapter, 'paid');
    expect((await finishLatency(adapter.getJob())).trackingCode).toBe(scenario('paid').trackingCode);
  });

  it('opens another job of the same owner without another code, keeping the session expiry', async () => {
    const auth = await signInAs(adapter, 'listed');
    expect(scenario('servicing').ownerId).toBe(scenario('listed').ownerId);
    const switched = await finishLatency(adapter.switchJob(' ct-demf-2345 '));
    expect(switched).toEqual(auth);
    expect((await finishLatency(adapter.getJob())).trackingCode).toBe(scenario('servicing').trackingCode);
    expect(adapter.currentSession()).toEqual(auth);
  });

  it('asks for a code for another owner and for a tracking code that does not exist, alike', async () => {
    await signInAs(adapter, 'listed');
    expect(scenario('returned').ownerId).not.toBe(scenario('listed').ownerId);
    const otherOwner = await finishLatency(adapter.switchJob(scenario('returned').trackingCode)).catch((error: unknown) => error);
    const unknown = await finishLatency(adapter.switchJob('CT-ZZZZ-9999')).catch((error: unknown) => error);
    expect(otherOwner).toMatchObject({ code: 'OTP_REQUIRED' });
    expect(unknown).toMatchObject({ code: 'OTP_REQUIRED', message: (otherOwner as Error).message });
    expect((await finishLatency(adapter.getJob())).trackingCode).toBe(scenario('listed').trackingCode);

    // The code sent to that owner's email opens it, as a session of that owner.
    await signInAs(adapter, 'returned');
    await expect(finishLatency(adapter.switchJob(scenario('listed').trackingCode))).rejects.toMatchObject({ code: 'OTP_REQUIRED' });
    await expect(finishLatency(adapter.switchJob(scenario('reversed').trackingCode))).resolves.toBeDefined();
  });

  it('does not switch jobs without a session', async () => {
    await expect(finishLatency(adapter.switchJob(scenario('servicing').trackingCode))).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  });

  it('does not coerce a numeric code into a credential string', async () => {
    await finishLatency(adapter.requestCode(scenario('listed').trackingCode));
    const invalid = { trackingCode: scenario('listed').trackingCode, code: 234567 } as unknown as TrackingSessionInput;
    await expect(finishLatency(adapter.createSession(invalid))).rejects.toMatchObject({ code: 'AUTH_FAILED' });
  });

  it('clears the memory session and invalidates a session request still in flight', async () => {
    await signInAs(adapter, 'listed');
    adapter.clearSession();
    await expect(finishLatency(adapter.getJob())).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });

    const { demoCode } = await finishLatency(adapter.requestCode(scenario('paid').trackingCode));
    const pending = adapter.createSession({ trackingCode: scenario('paid').trackingCode, code: demoCode! });
    adapter.clearSession();
    await expect(finishLatency(pending)).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  });

  it('expires after one hour', async () => {
    const auth = await signInAs(adapter, 'listed');
    const remaining = Date.parse(auth.expiresAt) - Date.now();
    expect(remaining).toBeLessThanOrEqual(60 * MINUTE);
    expect(remaining).toBeGreaterThanOrEqual(60 * MINUTE - 450);
    vi.setSystemTime(Date.parse(auth.expiresAt) - 1_000);
    expect((await finishLatency(adapter.getJob())).trackingCode).toBe(scenario('listed').trackingCode);
    vi.setSystemTime(new Date(auth.expiresAt));
    await expect(finishLatency(adapter.getJob())).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
    expect(adapter.currentSession()).toBeNull();
  });

  it('keeps the session across a reload in the given store, holding only the scenario and expiry', async () => {
    const store = memoryStore();
    const auth = await signInAs(createMockTrackingAdapter(store), 'paid');
    expect(store.entries()).toEqual([[expect.any(String), { ownerId: scenario('paid').ownerId, key: 'paid', expiresAt: Date.parse(auth.expiresAt) }]]);

    const reloaded = createMockTrackingAdapter(store);
    expect(reloaded.currentSession()).toEqual(auth);
    expect((await finishLatency(reloaded.getJob())).trackingCode).toBe(scenario('paid').trackingCode);

    reloaded.clearSession();
    expect(store.entries()).toEqual([]);
    expect(createMockTrackingAdapter(store).currentSession()).toBeNull();
  });

  it('ignores a stored session that has expired, runs too long or names no demo job', async () => {
    const store = memoryStore();
    const auth = await signInAs(createMockTrackingAdapter(store), 'listed');
    const [[storageKey]] = store.entries();
    const restored = (stored: unknown) => {
      store.setItem(storageKey, JSON.stringify(stored));
      return createMockTrackingAdapter(store).currentSession();
    };

    const ownerId = scenario('listed').ownerId;
    expect(restored({ ownerId, key: 'listed', expiresAt: Date.now() + 24 * 60 * 60 * 1_000 })).toBeNull();
    expect(restored({ ownerId, key: 'unknown', expiresAt: Date.parse(auth.expiresAt) })).toBeNull();
    // A job of another owner under this owner's session.
    expect(restored({ ownerId, key: 'returned', expiresAt: Date.parse(auth.expiresAt) })).toBeNull();
    store.setItem(storageKey, 'not json');
    expect(createMockTrackingAdapter(store).currentSession()).toBeNull();

    restored({ ownerId, key: 'listed', expiresAt: Date.parse(auth.expiresAt) });
    vi.setSystemTime(new Date(auth.expiresAt));
    expect(createMockTrackingAdapter(store).currentSession()).toBeNull();
  });

  it('returns HTML demo metadata and rejects an attachment from another job', async () => {
    await signInAs(adapter, 'paid');
    const paid = await finishLatency(adapter.getJob());
    const foreignAttachmentId = paid.attachments.find((item) => item.demoType === 'payout')!.attachmentId;

    await signInAs(adapter, 'listed');
    const listed = await finishLatency(adapter.getJob());
    const evidence = await finishLatency(adapter.getAttachment(listed.attachments[0].attachmentId));
    expect(evidence).toMatchObject({ mimeType: 'text/html', assetUrl: null, availability: 'AVAILABLE' });
    expect(evidence.name).not.toMatch(/\.pdf$/i);
    await expect(finishLatency(adapter.getAttachment(foreignAttachmentId))).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('does not reuse document totals or assert a transfer for a pending settlement', async () => {
    await signInAs(adapter, 'settled');
    const job = await finishLatency(adapter.getJob());
    expect(job.currentStatus).toBe('SETTLED');
    expect(job.finance).toMatchObject({ amountScope: 'JOB', liabilityStatus: 'OPEN', allocationStatus: 'UNALLOCATED', cashTransferredAmount: null, withholdingTaxAmount: null });
    expect(stateOf(job, 'PAYOUT')).toBe('CURRENT');
  });

  it('closes a paid job without claiming a transfer or WHT for its one watch', async () => {
    await signInAs(adapter, 'paid');
    const job = await finishLatency(adapter.getJob());
    expect(job.currentStatus).toBe('PAID');
    expect(job.finance).toEqual({ currency: 'THB', amountScope: 'JOB', approvedNetAmount: '350000.00', liabilityStatus: 'CLOSED', allocationStatus: 'UNALLOCATED', cashTransferredAmount: null, withholdingTaxAmount: null });
    expect(stateOf(job, 'PAYOUT')).toBe('DONE');
  });

  it('keeps corrected history but does not claim cash was recovered after reversal', async () => {
    await signInAs(adapter, 'reversed');
    const job = await finishLatency(adapter.getJob());
    const oldPaid = job.timeline.find((event) => event.type === 'PAID')!;
    const reversal = job.timeline.find((event) => event.type === 'PAYOUT_REVERSED')!;
    expect(reversal.correctsEventIds).toContain(oldPaid.eventId);
    expect(job.currentStatus).toBe('SETTLED');
    expect(job.statusLabel).toBe('อยู่ระหว่างตรวจสอบยอดจ่าย');
    expect(job.finance).toMatchObject({ liabilityStatus: 'OPEN', cashTransferredAmount: null, withholdingTaxAmount: null });
    expect(stateOf(job, 'PAYOUT')).toBe('CURRENT');
    expect(job.attachments.some((item) => item.demoType === 'payout')).toBe(false);
  });

  it('has no financial claim or completed sale milestone after an early owner return', async () => {
    await signInAs(adapter, 'returned');
    const job = await finishLatency(adapter.getJob());
    expect(job.currentStatus).toBe('RETURNED');
    expect(job.finance).toBeNull();
    expect(job.timeline.at(-1)?.type).toBe('RETURNED');
    expect(job.timeline.at(-1)?.stage).toBeNull();
    expect(job.milestones.map((item) => item.state)).toEqual(['DONE', 'UPCOMING', 'UPCOMING', 'UPCOMING', 'UPCOMING', 'UPCOMING']);
  });

  it('skips service for a watch that needed no repair and counts it as passed', async () => {
    await signInAs(adapter, 'listed');
    const job = await finishLatency(adapter.getJob());
    expect(job.milestones.map((item) => item.state)).toEqual(['DONE', 'DONE', 'SKIPPED', 'DONE', 'UPCOMING', 'UPCOMING']);
    expect(job.timeline.some((event) => event.stage === 'SERVICE')).toBe(false);
    expect(job.finance).toBeNull();
  });

  it('marks the stage under way, and keeps the photos after service', async () => {
    await signInAs(adapter, 'servicing');
    const servicing = await finishLatency(adapter.getJob());
    expect(servicing.currentStatus).toBe('IN_REPAIR');
    expect(servicing.milestones.map((item) => item.state)).toEqual(['DONE', 'DONE', 'CURRENT', 'UPCOMING', 'UPCOMING', 'UPCOMING']);
    // Its quote and its start show (Watches on Home H7), never the amount.
    expect(servicing.timeline.slice(-2).map((event) => [event.type, event.stage])).toEqual([['REPAIR_QUOTED', 'SERVICE'], ['REPAIR_STARTED', 'SERVICE']]);

    await signInAs(adapter, 'selling');
    const selling = await finishLatency(adapter.getJob());
    expect(selling.milestones.map((item) => item.state)).toEqual(['DONE', 'DONE', 'DONE', 'DONE', 'CURRENT', 'UPCOMING']);
    expect(selling.attachments.map((item) => item.demoType)).toEqual(['intake', 'contract', 'service', 'listing']);
    expect(selling.finance).toBeNull();
  });

  it('lists every scenario in the six stages, with its events in stage order', async () => {
    for (const { key } of demoScenarios) {
      await signInAs(adapter, key);
      const job = await finishLatency(adapter.getJob());
      const order = job.timeline.flatMap((event) => (event.stage ? [stageKeys.indexOf(event.stage)] : []));
      expect(job.milestones.map((item) => item.key)).toEqual(stageKeys);
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
  });

  it('returns independent snapshots so a UI mutation cannot alter the fixture', async () => {
    await signInAs(adapter, 'listed');
    const first = await finishLatency(adapter.getJob());
    first.timeline[0].label = 'changed by the UI';
    first.attachments.splice(0);
    const second = await finishLatency(adapter.getJob());
    expect(second.timeline[0].label).toBe('ตรวจสอบสภาพนาฬิกา');
    expect(second.attachments.length).toBeGreaterThan(0);
  });
});
