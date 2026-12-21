import type {
  CodeRequest,
  DemoScenarioKey,
  TrackingAdapter,
  TrackingSession,
  TrackingSessionInput,
} from '../types/tracking';
import { demoScenarios, getDemoJobFixture } from './fixtures';

export { demoScenarios } from './fixtures';

export type TrackingAdapterErrorCode = 'AUTH_FAILED' | 'SESSION_EXPIRED' | 'NOT_FOUND' | 'OTP_REQUIRED' | 'RATE_LIMITED';

export class TrackingAdapterError extends Error {
  readonly code: TrackingAdapterErrorCode;

  constructor(code: TrackingAdapterErrorCode, message: string) {
    super(message);
    this.name = 'TrackingAdapterError';
    this.code = code;
  }
}

const SESSION_DURATION_MS = 15 * 60 * 1_000;
const STORAGE_KEY = 'ct-tracking-session';
const CODES_KEY = 'ct-tracking-codes';
/** One-time codes: good for 10 minutes and one sign-in; a new one after a minute, at most five an hour per tracking code. */
const CODE_DURATION_MS = 10 * 60 * 1_000;
const RESEND_AFTER_MS = 60 * 1_000;
const SENDS_PER_HOUR = 5;
const HOUR_MS = 60 * 60 * 1_000;
/** Wrong tries before a code is spent and a new one must be asked for. */
const MAX_ATTEMPTS = 5;
const AUTH_MESSAGE = 'รหัส OTP ไม่ถูกต้องหรือหมดอายุ กรุณาตรวจรหัส หรือขอรหัสใหม่';
const EXPIRED_MESSAGE = 'กรุณายืนยันเลข Tracking และรหัส OTP อีกครั้ง';
const OTP_REQUIRED_MESSAGE = 'เลขนี้ไม่ได้อยู่ในอีเมลเดียวกับงานที่เปิดอยู่ กรุณายืนยันด้วยรหัส OTP ที่ส่งไปยังอีเมลเจ้าของเลขนี้';
const RATE_LIMIT_MESSAGE = 'ขอรหัสบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่';
const trackingPattern = /^CT-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/;

const simulateLatency = () => new Promise<void>((resolve) => {
  setTimeout(resolve, 200 + Math.floor(Math.random() * 251));
});

/**
 * One-time codes mix capital letters and digits, leaving out those easily
 * mistaken for each other (0/O, 1/I), with the same 32 characters as tracking
 * codes, so each random byte maps onto one evenly.
 */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const randomCode = () => [...crypto.getRandomValues(new Uint8Array(CODE_LENGTH))]
  .map((byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length])
  .join('');

/** The latest code sent for a tracking code; `key` is null for a code that names no job, which can never sign in. */
type PendingCode = { code: string; key: DemoScenarioKey | null; sentAt: number; expiresAt: number; attempts: number };

/** The owner the session was opened for, and the job open now; switching changes only the job. */
type StoredSession = { ownerId: string; key: DemoScenarioKey; expiresAt: number };

const ownerOf = (key: DemoScenarioKey | undefined) => demoScenarios.find((item) => item.key === key)?.ownerId;
const normalizeCode = (value: unknown) => (typeof value === 'string' ? value.trim().toUpperCase() : '');
type SessionStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The tab's sessionStorage, or null where the browser blocks it (or outside a browser). */
export function tabSessionStorage(): SessionStore | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** The browser's localStorage, shared by tabs, or null where it is blocked (or outside a browser). */
export function sharedLocalStorage(): SessionStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * A stored session counts only if it names a demo job of the owner it was
 * opened for, and has not expired nor runs past the usual length.
 */
function readStoredSession(store: SessionStore | null): StoredSession | null {
  try {
    const stored: unknown = JSON.parse(store?.getItem(STORAGE_KEY) ?? 'null');
    if (!stored || typeof stored !== 'object') return null;
    const { ownerId, key, expiresAt } = stored as Partial<StoredSession>;
    const now = Date.now();
    if (typeof ownerId !== 'string' || ownerOf(key) !== ownerId || typeof expiresAt !== 'number') return null;
    if (expiresAt <= now || expiresAt > now + SESSION_DURATION_MS) return null;
    return { ownerId, key: key!, expiresAt };
  } catch {
    return null;
  }
}

/**
 * UI demonstration only. All checks run in the browser, and no backend,
 * email, secure authentication, ERP call or persistence exists. Signing in
 * asks for a one-time code by email; with no email to send, the demo hands
 * the code back for the page to show. Asking for any well-formed or
 * malformed code gets the same answer, and only a real job's code can sign
 * in. The session holds its owner, the open job and the expiry, never a code.
 * It belongs to the owner (email) the code went to, so that owner's other
 * jobs open without another code until it expires; any other job needs its
 * own. Given a store (the tab's sessionStorage in the app), it keeps that
 * session so a reload stays signed in until it expires or the tab closes.
 */
export function createMockTrackingAdapter(
  store: SessionStore | null = null,
  codeStore: SessionStore | null = null,
): TrackingAdapter & { openDemo(key: DemoScenarioKey): Promise<TrackingSession> } {
  let session = readStoredSession(store);
  let generation = 0;
  const sends = new Map<string, number[]>();

  /**
   * Codes waiting to be used. In the app they are kept in localStorage, which
   * every tab shares, so the email's link works in the new tab it opens, as a
   * server would make it work. Demo only: a real server keeps them, hashed.
   */
  const codes = (() => {
    let entries: Record<string, PendingCode> = {};
    try {
      const stored: unknown = JSON.parse(codeStore?.getItem(CODES_KEY) ?? '{}');
      if (stored && typeof stored === 'object') entries = stored as Record<string, PendingCode>;
    } catch {
      // A broken store starts empty.
    }
    const save = () => {
      // Expired codes are dropped whenever the store is written.
      const now = Date.now();
      entries = Object.fromEntries(Object.entries(entries).filter(([, pending]) => pending.expiresAt > now));
      try {
        codeStore?.setItem(CODES_KEY, JSON.stringify(entries));
      } catch {
        // Storage full or blocked: the codes still work in this tab.
      }
    };
    return {
      get: (code: string): PendingCode | undefined => entries[code],
      set: (code: string, pending: PendingCode) => { entries[code] = pending; save(); },
      delete: (code: string) => { delete entries[code]; save(); },
      save,
    };
  })();

  const describe = (pending: PendingCode): CodeRequest => ({
    expiresAt: new Date(pending.expiresAt).toISOString(),
    resendAfter: new Date(pending.sentAt + RESEND_AFTER_MS).toISOString(),
    demoCode: pending.code,
  });

  const setSession = (next: StoredSession | null) => {
    session = next;
    try {
      if (next) store?.setItem(STORAGE_KEY, JSON.stringify(next));
      else store?.removeItem(STORAGE_KEY);
    } catch {
      // Storage full or blocked: the session still lasts until the next reload.
    }
  };

  const requireSession = () => {
    // The open job must still belong to the session's owner; a real server checks the job's current owner every time.
    if (!session || session.expiresAt <= Date.now() || ownerOf(session.key) !== session.ownerId) {
      setSession(null);
      throw new TrackingAdapterError('SESSION_EXPIRED', EXPIRED_MESSAGE);
    }
    return session;
  };

  const startSession = (key: DemoScenarioKey) => {
    const expiresAt = Date.now() + SESSION_DURATION_MS;
    setSession({ ownerId: ownerOf(key)!, key, expiresAt });
    return { expiresAt: new Date(expiresAt).toISOString() };
  };

  return {
    async requestCode(trackingCode: string) {
      await simulateLatency();
      const code = normalizeCode(trackingCode);
      const now = Date.now();
      const latest = codes.get(code);
      // Asked again within the minute: the code already sent stands, and nothing new is sent.
      if (latest && now - latest.sentAt < RESEND_AFTER_MS) return describe(latest);
      const recent = (sends.get(code) ?? []).filter((at) => now - at < HOUR_MS);
      if (recent.length >= SENDS_PER_HOUR) throw new TrackingAdapterError('RATE_LIMITED', RATE_LIMIT_MESSAGE);
      sends.set(code, [...recent, now]);
      const scenario = trackingPattern.test(code) ? demoScenarios.find((item) => item.trackingCode === code) : undefined;
      // A new code replaces the last one, which stops working.
      const pending = { code: randomCode(), key: scenario?.key ?? null, sentAt: now, expiresAt: now + CODE_DURATION_MS, attempts: 0 };
      codes.set(code, pending);
      return describe(pending);
    },

    // A failed attempt leaves the open session as it was, so a wrong code for the next job keeps the current one.
    async createSession(input: TrackingSessionInput) {
      const requestGeneration = ++generation;
      await simulateLatency();
      if (requestGeneration !== generation) {
        throw new TrackingAdapterError('SESSION_EXPIRED', EXPIRED_MESSAGE);
      }
      const trackingCode = normalizeCode(input?.trackingCode);
      // Codes are read without regard to case.
      const code = typeof input?.code === 'string' ? input.code.trim().toUpperCase() : '';
      const pending = codes.get(trackingCode);
      // Wrong, expired, spent and never-asked-for codes all fail alike.
      if (!pending || pending.expiresAt <= Date.now() || !/^[A-Z0-9]{6}$/.test(code)) {
        throw new TrackingAdapterError('AUTH_FAILED', AUTH_MESSAGE);
      }
      if (code !== pending.code || !pending.key) {
        pending.attempts += 1;
        if (pending.attempts >= MAX_ATTEMPTS) codes.delete(trackingCode);
        else codes.save();
        throw new TrackingAdapterError('AUTH_FAILED', AUTH_MESSAGE);
      }
      codes.delete(trackingCode);
      return startSession(pending.key);
    },

    /** Demo controls only: opens a scenario's job as if its code had been confirmed. Not part of the customer contract. */
    async openDemo(key: DemoScenarioKey) {
      ++generation;
      await simulateLatency();
      return startSession(key);
    },

    async getJob() {
      const requestGeneration = generation;
      await simulateLatency();
      if (requestGeneration !== generation) {
        throw new TrackingAdapterError('SESSION_EXPIRED', EXPIRED_MESSAGE);
      }
      const current = requireSession();
      return { ...getDemoJobFixture(current.key), fetchedAt: new Date().toISOString() };
    },

    async getAttachment(attachmentId: string) {
      const requestGeneration = generation;
      await simulateLatency();
      if (requestGeneration !== generation) {
        throw new TrackingAdapterError('SESSION_EXPIRED', EXPIRED_MESSAGE);
      }
      const current = requireSession();
      const attachment = getDemoJobFixture(current.key).attachments.find((item) => item.attachmentId === attachmentId);
      if (!attachment || attachment.availability !== 'AVAILABLE') {
        throw new TrackingAdapterError('NOT_FOUND', 'ไม่พบหลักฐานที่เปิดดูได้สำหรับงานนี้');
      }
      return attachment;
    },

    async switchJob(trackingCode: string) {
      // Unlike signing in, switching leaves other requests of the session running.
      const requestGeneration = generation;
      await simulateLatency();
      if (requestGeneration !== generation) {
        throw new TrackingAdapterError('SESSION_EXPIRED', EXPIRED_MESSAGE);
      }
      const current = requireSession();
      const code = normalizeCode(trackingCode);
      const target = trackingPattern.test(code) ? demoScenarios.find((item) => item.trackingCode === code) : undefined;
      // Another owner's code and a code that does not exist fail alike, so neither is given away.
      if (!target || target.ownerId !== current.ownerId) {
        throw new TrackingAdapterError('OTP_REQUIRED', OTP_REQUIRED_MESSAGE);
      }
      setSession({ ...current, key: target.key });
      return { expiresAt: new Date(current.expiresAt).toISOString() };
    },

    currentSession() {
      if (!session || session.expiresAt <= Date.now()) return null;
      return { expiresAt: new Date(session.expiresAt).toISOString() };
    },

    clearSession() {
      generation += 1;
      setSession(null);
    },
  };
}

export const mockTrackingAdapter = createMockTrackingAdapter(tabSessionStorage(), sharedLocalStorage());
